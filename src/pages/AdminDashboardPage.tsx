import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Clock3,
  Database,
  DollarSign,
  Eye,
  Layers,
  LayoutDashboard,
  MessageSquareText,
  Radio,
  RefreshCw,
  Search,
  Server,
  ShoppingBag,
  Sliders,
  Sparkles,
  Truck,
  Users,
  Plus,
  Trash2,
  Upload,
  Check,
  XCircle,
  Pencil,
} from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import OrderDesignModal, { type StaffOrderDesign } from '../components/orders/OrderDesignModal';
import { EmptyState, ErrorBanner, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui/SystemUi';
import { formatCurrency } from '../config/business';
import { api } from '../lib/api';
import CakeImage from '../components/common/CakeImage';

type AdminTab = 'overview' | 'orders' | 'pricing' | 'catalog' | 'crm' | 'system';

type Summary = {
  total_orders: number;
  total_revenue: number;
  pending_orders: number;
  processing_orders: number;
  completed_orders: number;
  cancelled_orders?: number;
};

type Order = StaffOrderDesign & {
  assigned_partner_id: number | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  design_name?: string | null;
  payment_status: string;
};

type Partner = { id: number; name: string; email: string };

type PricingRule = {
  id: string;
  category: string;
  label: string;
  amount: number | string;
  updated_at?: string;
};

type CatalogCake = {
  id: number | string;
  name: string;
  slug?: string;
  occasion: string;
  category?: string;
  price: number;
  serves: string;
  tag?: string;
  description: string;
  image_url?: string | null;
  imageUrl?: string | null;
  image?: string | null;
  updated_at?: string | null;
  updatedAt?: string | null;
  colors: string[];
  preset?: { size: string; tiers: number; shape: string; message?: string };
  is_available?: boolean;
  is_featured?: boolean;
  status?: string;
  display_order?: number;
};

type AdminGalleryItem = {
  id: number;
  source_type: 'customer_design' | 'admin_design';
  title: string;
  category: string;
  occasion: string;
  short_description: string;
  image_url: string | null;
  status: 'submitted' | 'approved' | 'published' | 'rejected' | 'withdrawn' | 'unpublished' | 'draft';
  submitter_name?: string;
  submitter_email?: string;
  inscriptions?: string[];
  rejection_reason?: string | null;
  published_at?: string;
  featured?: boolean;
  display_order?: number;
  created_at: string;
};

type Customer = {
  id: number;
  name: string;
  email: string;
  phone: string;
  total_orders: number;
  lifetime_value: number;
  notes?: string;
};

type SystemUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: string;
};

type OutboxItem = {
  id: number;
  user_id: number | null;
  channel: string;
  recipient: string;
  template: string;
  status: string;
  attempts: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  user_name?: string | null;
};

type SystemStatus = {
  database: { connected: boolean; totalConnections: number; idleConnections: number; waitingConnections: number };
  orders: { total_orders: number; pending_orders: number; processing_orders: number; completed_orders: number; cancelled_orders: number };
  deliveries: { total_deliveries: number; out_for_delivery: number; unassigned: number };
  outbox: { total_notifications: number; pending_notifications: number; sent_notifications: number; failed_notifications: number };
  server: { uptimeSeconds: number; nodeVersion: string; memoryUsageMB: number };
};

const TEMPLATE_MODELS = [
  { id: 'fish', label: 'Fish-shaped celebration cake', modelPath: '/models/cakes/fish/scene.gltf', price: 2200 },
  { id: 'shark', label: 'Shark ocean cake', modelPath: '/models/cakes/shark/model.glb', price: 2900 },
  { id: 'lion', label: 'Safari lion cake', modelPath: '/models/cakes/lion/model.glb', price: 2800 },
  { id: 'butterfly', label: 'Garden butterfly cake', modelPath: '/models/cakes/butterfly/model.glb', price: 2400 },
  { id: 'rabbit', label: 'Pastel rabbit cake', modelPath: '/models/cakes/rabbit/model.glb', price: 2300 },
  { id: 'dinosaur', label: 'Jurassic dinosaur cake', modelPath: '/models/cakes/dinosaur/model.glb', price: 3000 },
  { id: 'car', label: 'Racing car sculpt', modelPath: '/models/cakes/car/model.glb', price: 2600 },
  { id: 'castle', label: 'Fairy tale castle cake', modelPath: '/models/cakes/castle/model.glb', price: 3200 },
  { id: 'football', label: 'Sports football cake', modelPath: '/models/cakes/football/model.glb', price: 2100 },
];

export default function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: AdminTab =
    tabParam === 'orders' ||
    tabParam === 'pricing' ||
    tabParam === 'catalog' ||
    tabParam === 'crm' ||
    tabParam === 'system'
      ? tabParam
      : 'overview';

  const setActiveTab = (tab: AdminTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === 'overview') {
        next.delete('tab');
      } else {
        next.set('tab', tab);
      }
      return next;
    });
  };

  // State across tabs
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successToast, setSuccessToast] = useState('');

  // Orders Tab state
  const [orders, setOrders] = useState<Order[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');

  // Pricing Rules state
  const [pricingRules, setPricingRules] = useState<PricingRule[]>([]);
  const [savingPricing, setSavingPricing] = useState(false);

  // Catalog & Gallery state
  const [catalogCakes, setCatalogCakes] = useState<CatalogCake[]>([]);
  const [galleryItems, setGalleryItems] = useState<AdminGalleryItem[]>([]);
  const [catalogSubTab, setCatalogSubTab] = useState<'cakes' | 'gallery' | 'templates'>('cakes');
  const [galleryFilter, setGalleryFilter] = useState<string>('all');
  const [isCreatingCake, setIsCreatingCake] = useState(false);
  const [newCakeName, setNewCakeName] = useState('');
  const [newCakePrice, setNewCakePrice] = useState('');
  const [newCakeOccasion, setNewCakeOccasion] = useState('birthday');
  const [newCakeCategory, setNewCakeCategory] = useState('birthday');
  const [newCakeServes, setNewCakeServes] = useState('10-14');
  const [newCakeTag, setNewCakeTag] = useState('');
  const [newCakeDesc, setNewCakeDesc] = useState('');
  const [newCakeFile, setNewCakeFile] = useState<File | null>(null);
  const [newCakeFeatured, setNewCakeFeatured] = useState(false);
  const [newCakeAvailable, setNewCakeAvailable] = useState(true);
  const [newCakeStatus, setNewCakeStatus] = useState<'draft' | 'published'>('published');
  const [newCakeDisplayOrder, setNewCakeDisplayOrder] = useState('0');

  // Edit Cake State
  const [editingCake, setEditingCake] = useState<CatalogCake | null>(null);
  const [editCakeName, setEditCakeName] = useState('');
  const [editCakePrice, setEditCakePrice] = useState('');
  const [editCakeCategory, setEditCakeCategory] = useState('birthday');
  const [editCakeOccasion, setEditCakeOccasion] = useState('birthday');
  const [editCakeServes, setEditCakeServes] = useState('10-14');
  const [editCakeTag, setEditCakeTag] = useState('');
  const [editCakeDesc, setEditCakeDesc] = useState('');
  const [editCakeFeatured, setEditCakeFeatured] = useState(false);
  const [editCakeAvailable, setEditCakeAvailable] = useState(true);
  const [editCakeStatus, setEditCakeStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [editCakeDisplayOrder, setEditCakeDisplayOrder] = useState('0');
  const [editCakeFile, setEditCakeFile] = useState<File | null>(null);

  // Create Admin Gallery State
  const [isCreatingGallery, setIsCreatingGallery] = useState(false);
  const [newGalleryTitle, setNewGalleryTitle] = useState('');
  const [newGalleryCategory, setNewGalleryCategory] = useState('celebration');
  const [newGalleryOccasion, setNewGalleryOccasion] = useState('celebration');
  const [newGalleryDesc, setNewGalleryDesc] = useState('');
  const [newGalleryFile, setNewGalleryFile] = useState<File | null>(null);
  const [newGalleryFeatured, setNewGalleryFeatured] = useState(false);
  const [newGalleryOrder, setNewGalleryOrder] = useState('0');
  const [newGalleryStatus, setNewGalleryStatus] = useState<'published' | 'draft'>('published');

  // Edit Gallery Item State
  const [editingGalleryItem, setEditingGalleryItem] = useState<AdminGalleryItem | null>(null);
  const [editGalleryTitle, setEditGalleryTitle] = useState('');
  const [editGalleryCategory, setEditGalleryCategory] = useState('celebration');
  const [editGalleryOccasion, setEditGalleryOccasion] = useState('celebration');
  const [editGalleryDesc, setEditGalleryDesc] = useState('');
  const [editGalleryFile, setEditGalleryFile] = useState<File | null>(null);
  const [editGalleryFeatured, setEditGalleryFeatured] = useState(false);
  const [editGalleryOrder, setEditGalleryOrder] = useState('0');
  const [editGalleryStatus, setEditGalleryStatus] = useState<string>('published');

  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // CRM state
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
  const [crmSearch, setCrmSearch] = useState('');

  // System & Outbox state
  const [outboxItems, setOutboxItems] = useState<OutboxItem[]>([]);
  const [outboxStatusFilter, setOutboxStatusFilter] = useState('');
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'overview') {
        const s = await api<Summary>('/admin/dashboard-summary');
        setSummary(s);
      } else if (activeTab === 'orders') {
        const params = new URLSearchParams({ limit: '50' });
        if (orderSearch.trim()) params.set('search', orderSearch.trim());
        if (orderStatusFilter) params.set('status', orderStatusFilter);
        if (paymentStatusFilter) params.set('paymentStatus', paymentStatusFilter);
        const [o, p] = await Promise.all([
          api<Order[]>(`/orders?${params}`),
          api<Partner[]>('/delivery-partners'),
        ]);
        setOrders(o);
        setPartners(p);
      } else if (activeTab === 'pricing') {
        const r = await api<PricingRule[]>('/admin/pricing-rules');
        setPricingRules(r);
      } else if (activeTab === 'catalog') {
        const [c, g] = await Promise.all([
          api<CatalogCake[]>('/admin/cakes').catch(() => api<CatalogCake[]>('/cakes')),
          api<AdminGalleryItem[]>('/admin/gallery').catch(() => []),
        ]);
        setCatalogCakes(c);
        setGalleryItems(g);
      } else if (activeTab === 'crm') {
        const [c, u] = await Promise.all([
          api<Customer[]>('/crm/customers'),
          api<SystemUser[]>('/admin/users'),
        ]);
        setCustomers(c);
        setSystemUsers(u);
      } else if (activeTab === 'system') {
        const [o, s] = await Promise.all([
          api<OutboxItem[]>('/admin/outbox'),
          api<SystemStatus>('/admin/system-status'),
        ]);
        setOutboxItems(o);
        setSystemStatus(s);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Order status modification
  const handleOrderStatusChange = async (orderId: number, newStatus: string) => {
    try {
      await api(`/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
      setSuccessToast(`Order #${orderId} status set to ${newStatus}`);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handlePaymentStatusChange = async (orderId: number, newPayment: string) => {
    try {
      await api(`/orders/${orderId}/payment-status`, { method: 'PATCH', body: JSON.stringify({ paymentStatus: newPayment }) });
      setSuccessToast(`Order #${orderId} payment set to ${newPayment}`);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment status update failed');
    }
  };

  // Pricing rules modification
  const handleRuleAmountChange = (ruleId: string, val: string) => {
    const num = Number(val);
    setPricingRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, amount: isNaN(num) ? val : num } : r))
    );
  };

  const savePricingRules = async () => {
    setSavingPricing(true);
    setError('');
    try {
      const payload = {
        rules: pricingRules.map((r) => ({ id: r.id, amount: Number(r.amount) || 0 })),
      };
      const updated = await api<PricingRule[]>('/admin/pricing-rules', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setPricingRules(updated);
      setSuccessToast('Pricing rules engine successfully updated and persisted in PostgreSQL!');
      window.setTimeout(() => setSuccessToast(''), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save pricing rules');
    } finally {
      setSavingPricing(false);
    }
  };

  // Pricing live simulator calculation
  const simBaseTier = Number(pricingRules.find((r) => r.id === 'base_tier_cost')?.amount) || 1200;
  const simLabour = Number(pricingRules.find((r) => r.id === 'tier_labour_cost')?.amount) || 600;
  const simSquare = Number(pricingRules.find((r) => r.id === 'square_shape_markup')?.amount) || 350;
  const simFondant = Number(pricingRules.find((r) => r.id === 'fondant_finish_markup')?.amount) || 800;
  const simTopper = Number(pricingRules.find((r) => r.id === 'custom_topper_markup')?.amount) || 250;
  const simulatedTotal = simBaseTier + (simBaseTier + simLabour + simSquare) + simFondant + simTopper;

  // CRM Note save
  const saveCustomerNote = async (customerId: number, notes: string) => {
    try {
      await api(`/crm/customers/${customerId}/note`, {
        method: 'PUT',
        body: JSON.stringify({ notes }),
      });
      setSuccessToast('CRM note updated.');
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save note');
    }
  };

  // Role change
  const handleUserRoleChange = async (userId: number, role: string) => {
    try {
      await api(`/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      setSuccessToast(`User role updated to ${role}`);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role change failed');
    }
  };

  // Product Cake Handlers
  const handleToggleCakeStatus = async (cake: CatalogCake) => {
    try {
      const nextStatus = cake.status === 'published' ? 'draft' : 'published';
      await api(`/admin/cakes/${cake.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      setSuccessToast(`Cake status updated to ${nextStatus}.`);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update cake status');
    }
  };

  const handleDeleteCake = async (cakeId: number | string) => {
    if (!confirm('Are you sure you want to remove this product cake from the catalog?')) return;
    try {
      await api(`/admin/cakes/${cakeId}`, { method: 'DELETE' });
      setSuccessToast('Product cake deleted.');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete product cake');
    }
  };

  const handleCreateCake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCakeName.trim()) {
      setError('Cake name is required');
      return;
    }
    const numPrice = Number(newCakePrice);
    if (isNaN(numPrice) || numPrice < 0) {
      setError('Valid non-negative price is required');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', newCakeName.trim());
      formData.append('price', String(numPrice));
      formData.append('category', newCakeCategory);
      formData.append('occasion', newCakeOccasion);
      formData.append('serves', newCakeServes);
      formData.append('tag', newCakeTag.trim());
      formData.append('description', newCakeDesc.trim());
      formData.append('is_featured', String(newCakeFeatured));
      formData.append('is_available', String(newCakeAvailable));
      formData.append('status', newCakeStatus);
      formData.append('display_order', String(parseInt(newCakeDisplayOrder, 10) || 0));
      if (newCakeFile) {
        formData.append('image', newCakeFile);
      }

      await api('/admin/cakes', {
        method: 'POST',
        body: formData,
      });

      setSuccessToast('New product cake created successfully!');
      setIsCreatingCake(false);
      setNewCakeName('');
      setNewCakePrice('');
      setNewCakeDesc('');
      setNewCakeTag('');
      setNewCakeFile(null);
      setNewCakeFeatured(false);
      setNewCakeAvailable(true);
      setNewCakeStatus('published');
      setNewCakeDisplayOrder('0');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create product cake');
    }
  };

  const startEditCake = (cake: CatalogCake) => {
    setEditingCake(cake);
    setEditCakeName(cake.name);
    setEditCakePrice(String(cake.price));
    setEditCakeCategory(cake.category || 'birthday');
    setEditCakeOccasion(cake.occasion || 'birthday');
    setEditCakeServes(cake.serves || '10-14');
    setEditCakeTag(cake.tag || '');
    setEditCakeDesc(cake.description || '');
    setEditCakeFeatured(Boolean(cake.is_featured));
    setEditCakeAvailable(cake.is_available !== false);
    setEditCakeStatus((cake.status as 'draft' | 'published' | 'archived') || 'published');
    setEditCakeDisplayOrder(String(cake.display_order ?? 0));
    setEditCakeFile(null);
  };

  const handleSaveEditCake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCake) return;
    if (!editCakeName.trim()) {
      setError('Cake name is required');
      return;
    }
    const numPrice = Number(editCakePrice);
    if (isNaN(numPrice) || numPrice < 0) {
      setError('Valid non-negative price is required');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', editCakeName.trim());
      formData.append('price', String(numPrice));
      formData.append('category', editCakeCategory);
      formData.append('occasion', editCakeOccasion);
      formData.append('serves', editCakeServes.trim());
      formData.append('tag', editCakeTag.trim());
      formData.append('description', editCakeDesc.trim());
      formData.append('is_featured', String(editCakeFeatured));
      formData.append('is_available', String(editCakeAvailable));
      formData.append('status', editCakeStatus);
      formData.append('display_order', String(parseInt(editCakeDisplayOrder, 10) || 0));
      if (editCakeFile) {
        formData.append('image', editCakeFile);
      }

      await api(`/admin/cakes/${editingCake.id}`, {
        method: 'PUT',
        body: formData,
      });

      setSuccessToast('Product cake updated successfully!');
      setEditingCake(null);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update product cake');
    }
  };

  const handleCreateAdminGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGalleryTitle.trim()) {
      setError('Title is required for gallery items');
      return;
    }
    if (!newGalleryFile) {
      setError('An image file (JPEG, PNG, or WebP) is required for admin gallery creations');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('title', newGalleryTitle.trim());
      formData.append('category', newGalleryCategory);
      formData.append('occasion', newGalleryOccasion);
      formData.append('short_description', newGalleryDesc.trim());
      formData.append('featured', String(newGalleryFeatured));
      formData.append('display_order', String(parseInt(newGalleryOrder, 10) || 0));
      formData.append('status', newGalleryStatus);
      formData.append('image', newGalleryFile);

      await api('/admin/gallery', {
        method: 'POST',
        body: formData,
      });

      setSuccessToast('In-house design created and saved to gallery!');
      setIsCreatingGallery(false);
      setNewGalleryTitle('');
      setNewGalleryDesc('');
      setNewGalleryFile(null);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create gallery item');
    }
  };

  const startEditGallery = (item: AdminGalleryItem) => {
    setEditingGalleryItem(item);
    setEditGalleryTitle(item.title);
    setEditGalleryCategory(item.category || 'celebration');
    setEditGalleryOccasion(item.occasion || 'celebration');
    setEditGalleryDesc(item.short_description || '');
    setEditGalleryFeatured(Boolean(item.featured));
    setEditGalleryOrder(String(item.display_order ?? 0));
    setEditGalleryStatus(item.status);
    setEditGalleryFile(null);
  };

  const handleSaveEditGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGalleryItem) return;
    if (!editGalleryTitle.trim()) {
      setError('Title is required');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('title', editGalleryTitle.trim());
      formData.append('category', editGalleryCategory);
      formData.append('occasion', editGalleryOccasion);
      formData.append('short_description', editGalleryDesc.trim());
      formData.append('featured', String(editGalleryFeatured));
      formData.append('display_order', String(parseInt(editGalleryOrder, 10) || 0));
      formData.append('status', editGalleryStatus);
      if (editGalleryFile) {
        formData.append('image', editGalleryFile);
      }

      await api(`/admin/gallery/${editingGalleryItem.id}`, {
        method: 'PUT',
        body: formData,
      });

      setSuccessToast('Gallery design updated successfully!');
      setEditingGalleryItem(null);
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update gallery item');
    }
  };

  // Gallery Moderation Handlers
  const handleApproveGalleryItem = async (id: number) => {
    try {
      await api(`/admin/gallery/${id}/approve`, { method: 'POST' });
      setSuccessToast('Gallery design approved.');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve item');
    }
  };

  const handlePublishGalleryItem = async (id: number) => {
    try {
      await api(`/admin/gallery/${id}/publish`, { method: 'POST' });
      setSuccessToast('Gallery design snapshot created and published to public Inspiration Gallery!');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish item');
    }
  };

  const handleUnpublishGalleryItem = async (id: number) => {
    try {
      await api(`/admin/gallery/${id}/unpublish`, { method: 'POST' });
      setSuccessToast('Gallery design unpublished.');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unpublish item');
    }
  };

  const handleRejectGalleryItem = async (id: number) => {
    try {
      await api(`/admin/gallery/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason.trim() || 'Does not meet bakery guidelines' }),
      });
      setSuccessToast('Gallery design rejected.');
      setRejectId(null);
      setRejectReason('');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject item');
    }
  };

  const handleDeleteGalleryItem = async (id: number) => {
    if (!confirm('Are you sure you want to delete this gallery item?')) return;
    try {
      await api(`/admin/gallery/${id}`, { method: 'DELETE' });
      setSuccessToast('Gallery design deleted.');
      void loadData();
      window.setTimeout(() => setSuccessToast(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item');
    }
  };

  const pendingGalleryCount = useMemo(() => {
    return galleryItems.filter((i) => i.status === 'submitted').length;
  }, [galleryItems]);

  const filteredGalleryItems = useMemo(() => {
    if (galleryFilter === 'all') return galleryItems;
    return galleryItems.filter((item) => item.status.toLowerCase() === galleryFilter.toLowerCase());
  }, [galleryItems, galleryFilter]);

  const filteredCustomers = useMemo(() => {
    const q = crmSearch.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter((c) => (c.name + ' ' + c.email + ' ' + (c.phone || '')).toLowerCase().includes(q));
  }, [customers, crmSearch]);

  const filteredOutbox = useMemo(() => {
    if (!outboxStatusFilter) return outboxItems;
    return outboxItems.filter((item) => item.status.toLowerCase() === outboxStatusFilter.toLowerCase());
  }, [outboxItems, outboxStatusFilter]);

  return (
    <AppShell
      title="Admin Executive Command Center"
      subtitle="Strategic management, order oversight, pricing coefficient rules, catalog presets, and system telemetry."
      actions={
        <div className="action-row">
          <button className="system-button secondary" onClick={() => loadData()}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      }
    >
      {selectedOrder && (
        <OrderDesignModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )}

      {error && <ErrorBanner message={error} />}

      {successToast && (
        <div className="system-alert success" style={{ marginBottom: 16 }}>
          <CheckCircle2 size={16} />
          <span>{successToast}</span>
        </div>
      )}

      {/* Top Functional Navigation Tabs */}
      <nav className="staff-nav-tabs" aria-label="Admin Navigation Tabs">
        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <LayoutDashboard size={15} />
          <span>Executive Overview</span>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <ShoppingBag size={15} />
          <span>Order Oversight</span>
          {orders.length > 0 && <small className="tab-pill-badge">{orders.length}</small>}
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'pricing' ? 'active' : ''}`}
          onClick={() => setActiveTab('pricing')}
        >
          <Sliders size={15} />
          <span>Pricing Rules Engine</span>
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'catalog' ? 'active' : ''}`}
          onClick={() => setActiveTab('catalog')}
        >
          <Layers size={15} />
          <span>Cake Catalog & 3D Assets</span>
          {catalogCakes.length > 0 && <small className="tab-pill-badge">{catalogCakes.length}</small>}
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'crm' ? 'active' : ''}`}
          onClick={() => setActiveTab('crm')}
        >
          <Users size={15} />
          <span>User Directory & CRM</span>
          {customers.length > 0 && <small className="tab-pill-badge">{customers.length}</small>}
        </button>

        <button
          type="button"
          className={`staff-nav-tab ${activeTab === 'system' ? 'active' : ''}`}
          onClick={() => setActiveTab('system')}
        >
          <Activity size={15} />
          <span>System & SMS Outbox</span>
          <span className="tab-live-dot" />
        </button>
      </nav>

      {/* =========================================================================
          TAB 1: EXECUTIVE OVERVIEW
          ========================================================================= */}
      {activeTab === 'overview' && (
        <>
          {loading ? (
            <LoadingState />
          ) : (
            <>
              <div className="system-grid system-grid-4">
                <StatCard
                  label="Total Orders"
                  value={summary?.total_orders || 0}
                  detail="All-time volume"
                  icon={<ShoppingBag />}
                />
                <StatCard
                  label="Gross Revenue"
                  value={formatCurrency(Number(summary?.total_revenue || 0))}
                  detail="Recorded order settlement"
                  icon={<CircleDollarSign />}
                />
                <StatCard
                  label="In Production"
                  value={summary?.processing_orders || 0}
                  detail="Active kitchen baking"
                  icon={<Clock3 />}
                />
                <StatCard
                  label="Fulfilled Orders"
                  value={summary?.completed_orders || 0}
                  detail="Delivered to customers"
                  icon={<ClipboardCheck />}
                />
              </div>

              <div className="system-grid system-grid-2 admin-panels">
                <Panel title="Operational Distribution" description="Current order state breakdown in production pipeline">
                  <div className="progress-list">
                    <div>
                      <span>Pending Verification</span>
                      <b>{summary?.pending_orders || 0}</b>
                    </div>
                    <div>
                      <span>Kitchen Production / Ready</span>
                      <b>{summary?.processing_orders || 0}</b>
                    </div>
                    <div>
                      <span>Completed & Handed Over</span>
                      <b>{summary?.completed_orders || 0}</b>
                    </div>
                  </div>
                </Panel>

                <Panel title="Executive Management Hub" description="Jump directly into administrative modules">
                  <div className="management-links">
                    <button type="button" className="system-button secondary" onClick={() => setActiveTab('orders')}>
                      <ShoppingBag size={16} /> Order Oversight & 3D Inspection
                    </button>
                    <button type="button" className="system-button secondary" onClick={() => setActiveTab('pricing')}>
                      <Sliders size={16} /> Pricing Rules Engine (Appendix S)
                    </button>
                    <button type="button" className="system-button secondary" onClick={() => setActiveTab('catalog')}>
                      <Layers size={16} /> 3D Preset Catalog & Showcase
                    </button>
                    <button type="button" className="system-button secondary" onClick={() => setActiveTab('crm')}>
                      <Users size={16} /> Customer CRM & Staff Roles
                    </button>
                    <button type="button" className="system-button secondary" onClick={() => setActiveTab('system')}>
                      <Activity size={16} /> Live SMS Outbox & System Health
                    </button>
                    <Link to="/admin/analytics" className="system-button ghost">
                      <span>Detailed Analytics & Cohorts →</span>
                    </Link>
                  </div>
                </Panel>
              </div>
            </>
          )}
        </>
      )}

      {/* =========================================================================
          TAB 2: ORDER OVERSIGHT
          ========================================================================= */}
      {activeTab === 'orders' && (
        <Panel
          title="Bakery order oversight"
          description="Real-time order statuses, payment confirmation, and 3D design inspection."
        >
          <div className="dashboard-filter-bar" style={{ marginBottom: 16 }}>
            <div className="search-box">
              <Search size={16} />
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ID, cake name, customer"
              />
            </div>
            <select
              className="system-select compact"
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
            >
              <option value="">All Order Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            <select
              className="system-select compact"
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
            >
              <option value="">All Payments</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Refunded">Refunded</option>
            </select>
            <button className="system-button" onClick={() => loadData()}>
              Filter
            </button>
            {(orderSearch || orderStatusFilter || paymentStatusFilter) && (
              <button
                className="system-button secondary"
                onClick={() => {
                  setOrderSearch('');
                  setOrderStatusFilter('');
                  setPaymentStatusFilter('');
                  void loadData();
                }}
              >
                Clear
              </button>
            )}
          </div>

          {loading ? (
            <LoadingState />
          ) : orders.length ? (
            <div className="system-table-wrap">
              <table className="system-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Cake Design</th>
                    <th>Customer Contact</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Order Status</th>
                    <th>Delivery Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <strong>#{o.id}</strong>
                        <small className="table-sub">{new Date(o.created_at).toLocaleDateString()}</small>
                      </td>
                      <td>
                        <div>
                          <strong>{o.cake_name}</strong>
                          <small className="table-sub">{o.design_name || 'Custom 3D specification'}</small>
                        </div>
                      </td>
                      <td>
                        <div>
                          <strong>{o.customer_name || 'Registered Customer'}</strong>
                          <small className="table-sub">{o.customer_email}</small>
                        </div>
                      </td>
                      <td>
                        <strong>{formatCurrency(Number(o.amount || 0))}</strong>
                      </td>
                      <td>
                        <select
                          className="system-select compact"
                          value={o.payment_status}
                          onChange={(e) => handlePaymentStatusChange(o.id, e.target.value)}
                        >
                          <option value="Paid">Paid</option>
                          <option value="Unpaid">Unpaid</option>
                          <option value="Refunded">Refunded</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="system-select compact"
                          value={o.status}
                          onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <StatusBadge value={o.delivery_status || 'Preparing'} />
                        {o.assigned_partner_id && (
                          <small className="table-sub">
                            {partners.find((p) => p.id === o.assigned_partner_id)?.name || `Partner #${o.assigned_partner_id}`}
                          </small>
                        )}
                      </td>
                      <td>
                        <div className="table-action-row">
                          <button
                            type="button"
                            className="system-button compact secondary"
                            onClick={() => setSelectedOrder(o)}
                            title="Inspect 3D wireframe, layers, and pricing breakdown"
                          >
                            <Eye size={13} /> 3D Preview
                          </button>
                          <Link
                            to={`/orders/${o.id}/messages`}
                            className="system-button ghost compact"
                            title="Direct communication thread"
                          >
                            <MessageSquareText size={13} /> Chat
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No orders found" description="Adjust filters or search terms." />
          )}
        </Panel>
      )}

      {/* =========================================================================
          TAB 3: PRICING RULES ENGINE (Appendix S)
          ========================================================================= */}
      {activeTab === 'pricing' && (
        <Panel
          title="Pricing Rules Engine (Appendix S)"
          description="Configure bakery base costs, tier scalability multipliers, dietary surcharges, and surface decoration pricing."
          action={
            <button
              type="button"
              className="system-button"
              disabled={savingPricing}
              onClick={savePricingRules}
            >
              <DollarSign size={15} /> {savingPricing ? 'Saving Rules…' : 'Save Pricing Engine'}
            </button>
          }
        >
          {loading ? (
            <LoadingState />
          ) : (
            <div className="admin-pricing-layout">
              <div className="pricing-rules-list">
                {pricingRules.map((rule) => (
                  <div className="pricing-rule-item" key={rule.id}>
                    <div className="pricing-rule-info">
                      <span>{rule.category}</span>
                      <strong>{rule.label}</strong>
                    </div>
                    <div className="pricing-rule-input-wrap">
                      <span>LKR</span>
                      <input
                        type="number"
                        className="system-input compact"
                        value={rule.amount}
                        onChange={(e) => handleRuleAmountChange(rule.id, e.target.value)}
                        min={0}
                        step={50}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pricing-sim-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Sparkles size={18} color="#f0a38f" />
                  <h3>Live Price Simulator</h3>
                </div>
                <p>
                  Demonstrates real-time calculation for a 2-Tier Celebration Cake (10" round + 8" square, fondant finish, custom piping message):
                </p>

                <div className="pricing-sim-breakdown">
                  <div className="pricing-sim-row">
                    <span>Base Tier 1 (Round sponge)</span>
                    <strong>LKR {simBaseTier.toLocaleString()}</strong>
                  </div>
                  <div className="pricing-sim-row">
                    <span>Tier 2 (Base + Labour + Square)</span>
                    <strong>LKR {(simBaseTier + simLabour + simSquare).toLocaleString()}</strong>
                  </div>
                  <div className="pricing-sim-row">
                    <span>Premium Fondant Finish</span>
                    <strong>LKR {simFondant.toLocaleString()}</strong>
                  </div>
                  <div className="pricing-sim-row">
                    <span>Custom Piping Wording</span>
                    <strong>LKR {simTopper.toLocaleString()}</strong>
                  </div>
                </div>

                <div className="pricing-sim-total">
                  <span>Simulated Cake Price</span>
                  <strong>{formatCurrency(simulatedTotal)}</strong>
                </div>

                <small style={{ display: 'block', marginTop: 14, color: '#f7d2c4', fontSize: 11 }}>
                  Note: Values update immediately on this panel. Click <strong>“Save Pricing Engine”</strong> above to commit changes into PostgreSQL.
                </small>
              </div>
            </div>
          )}
        </Panel>
      )}

      {/* =========================================================================
          TAB 4: CAKE CATALOG & 3D ASSETS (Appendix T)
          ========================================================================= */}
      {activeTab === 'catalog' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Sub-tab Navigation */}
          <div style={{ display: 'flex', gap: 10, borderBottom: '1px solid var(--portal-line)', paddingBottom: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`system-button ${catalogSubTab === 'cakes' ? 'primary' : 'secondary'}`}
              onClick={() => setCatalogSubTab('cakes')}
            >
              <ShoppingBag size={15} /> Commercial Cakes ({catalogCakes.length})
            </button>
            <button
              type="button"
              className={`system-button ${catalogSubTab === 'gallery' ? 'primary' : 'secondary'}`}
              onClick={() => setCatalogSubTab('gallery')}
            >
              <Sparkles size={15} /> Inspiration Gallery Moderation
              {pendingGalleryCount > 0 && (
                <span
                  style={{
                    background: '#e05a47',
                    color: '#fff',
                    borderRadius: 99,
                    padding: '2px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    marginLeft: 6,
                  }}
                >
                  {pendingGalleryCount} Pending
                </span>
              )}
            </button>
            <button
              type="button"
              className={`system-button ${catalogSubTab === 'templates' ? 'primary' : 'secondary'}`}
              onClick={() => setCatalogSubTab('templates')}
            >
              <Layers size={15} /> 3D Sculpted Templates ({TEMPLATE_MODELS.length})
            </button>
          </div>

          {/* Sub-Tab 1: Commercial Product Cakes */}
          {catalogSubTab === 'cakes' && (
            <Panel
              title="Storefront Commercial Cakes"
              description="Manage celebratory cakes displayed in the store catalog and featured on the landing page."
              action={
                <button
                  type="button"
                  className="system-button primary"
                  onClick={() => setIsCreatingCake(!isCreatingCake)}
                >
                  <Plus size={15} /> {isCreatingCake ? 'Cancel' : 'Add New Cake'}
                </button>
              }
            >
              {/* Curator Guideline Banner */}
              <div
                style={{
                  padding: '12px 16px',
                  background: '#fff8eb',
                  border: '1px solid #fde68a',
                  borderRadius: 10,
                  marginBottom: 18,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  color: '#92400e',
                  fontSize: 13,
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>
                  <strong>Curator guideline:</strong> Upload a unique product image before featuring this cake on the landing page. Products without images are marked <em>Image required</em> and will not appear in featured storefront showcases until a verified photograph is uploaded.
                </span>
              </div>

              {/* Create Cake Form */}
              {isCreatingCake && (
                <form
                  onSubmit={handleCreateCake}
                  style={{
                    marginBottom: 24,
                    padding: 20,
                    background: '#faf6f4',
                    border: '1px solid var(--portal-line)',
                    borderRadius: 14,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: 16,
                  }}
                >
                  <h4 style={{ gridColumn: '1 / -1', margin: 0, fontSize: 16, color: '#2b1712' }}>
                    Create New Commercial Cake
                  </h4>
                  <div className="system-field">
                    <label>Cake Name *</label>
                    <input
                      type="text"
                      className="system-input"
                      placeholder="e.g. Pistachio Raspberry Symphony"
                      value={newCakeName}
                      onChange={(e) => setNewCakeName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="system-field">
                    <label>Price (LKR) *</label>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      className="system-input"
                      placeholder="e.g. 5800"
                      value={newCakePrice}
                      onChange={(e) => setNewCakePrice(e.target.value)}
                      required
                    />
                  </div>
                  <div className="system-field">
                    <label>Occasion</label>
                    <select
                      className="system-select"
                      value={newCakeOccasion}
                      onChange={(e) => setNewCakeOccasion(e.target.value)}
                    >
                      <option value="birthday">Birthday</option>
                      <option value="wedding">Wedding</option>
                      <option value="anniversary">Anniversary</option>
                      <option value="baby_shower">Baby Shower</option>
                      <option value="corporate">Corporate</option>
                      <option value="custom">Custom Celebrations</option>
                    </select>
                  </div>
                  <div className="system-field">
                    <label>Serves Estimate</label>
                    <input
                      type="text"
                      className="system-input"
                      placeholder="e.g. 10-14"
                      value={newCakeServes}
                      onChange={(e) => setNewCakeServes(e.target.value)}
                    />
                  </div>
                  <div className="system-field">
                    <label>Tag / Badge</label>
                    <input
                      type="text"
                      className="system-input"
                      placeholder="e.g. Signature, Bestseller, Chef's Special"
                      value={newCakeTag}
                      onChange={(e) => setNewCakeTag(e.target.value)}
                    />
                  </div>
                  <div className="system-field">
                    <label>Category</label>
                    <select
                      className="system-select"
                      value={newCakeCategory}
                      onChange={(e) => setNewCakeCategory(e.target.value)}
                    >
                      <option value="birthday">Birthday</option>
                      <option value="wedding">Wedding</option>
                      <option value="anniversary">Anniversary</option>
                      <option value="celebration">Celebration</option>
                      <option value="chocolate">Chocolate</option>
                      <option value="gourmet">Gourmet</option>
                    </select>
                  </div>
                  <div className="system-field">
                    <label>Display Order</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="system-input"
                      placeholder="0"
                      value={newCakeDisplayOrder}
                      onChange={(e) => setNewCakeDisplayOrder(e.target.value)}
                    />
                  </div>
                  <div className="system-field">
                    <label>Cake Image Upload (Optional)</label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="system-input"
                      onChange={(e) => setNewCakeFile(e.target.files?.[0] || null)}
                    />
                    <small style={{ fontSize: 11, color: '#8d7870' }}>
                      Upload real photographic asset (JPEG, PNG, or WebP). If omitted, cake is created with "Image required".
                    </small>
                  </div>
                  <div className="system-field" style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 24 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={newCakeFeatured}
                        onChange={(e) => setNewCakeFeatured(e.target.checked)}
                      />
                      <span>Featured on Landing Page</span>
                    </label>
                  </div>
                  <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Description</label>
                    <textarea
                      className="system-input"
                      rows={3}
                      placeholder="Enter ingredients, flavour profile, and decoration details..."
                      value={newCakeDesc}
                      onChange={(e) => setNewCakeDesc(e.target.value)}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="system-button secondary"
                      onClick={() => setIsCreatingCake(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="system-button primary">
                      <Plus size={15} /> Save & Publish Cake
                    </button>
                  </div>
                </form>
              )}

              {loading ? (
                <LoadingState />
              ) : catalogCakes.length === 0 ? (
                <EmptyState
                  title="No commercial cakes in catalog"
                  description="Use the button above to add your first commercial product cake."
                />
              ) : (
                <div className="catalog-admin-grid">
                  {catalogCakes.map((cake) => {
                    const isPublished = cake.status === 'published';
                    const hasRealImage = Boolean(cake.image_url && cake.image_url.trim());
                    return (
                      <div className="catalog-admin-card" key={cake.id}>
                        <div style={{ height: 160, overflow: 'hidden', background: '#f5ede8', position: 'relative' }}>
                          <CakeImage
                            cake={cake}
                            src={cake.image_url ?? cake.imageUrl ?? cake.image}
                            className="w-full h-full object-cover"
                            alt={cake.name}
                            updatedAt={cake.updated_at}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              top: 8,
                              right: 8,
                              background: isPublished ? '#1b6339' : '#856404',
                              color: '#fff',
                              borderRadius: 99,
                              padding: '2px 8px',
                              fontSize: 10,
                              fontWeight: 800,
                              textTransform: 'uppercase',
                            }}
                          >
                            {isPublished ? 'Published' : 'Draft'}
                          </span>

                          {!hasRealImage && (
                            <span
                              style={{
                                position: 'absolute',
                                bottom: 8,
                                left: 8,
                                background: '#dc2626',
                                color: '#fff',
                                borderRadius: 6,
                                padding: '2px 8px',
                                fontSize: 10,
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                              }}
                            >
                              Image required
                            </span>
                          )}
                        </div>
                        <div className="catalog-card-header">
                          <div>
                            <h3>{cake.name}</h3>
                            <span>Occasion: {cake.occasion}</span>
                          </div>
                          {cake.tag && <span className="system-tag">{cake.tag}</span>}
                        </div>

                        <div className="catalog-card-body">
                          <p>{cake.description}</p>
                          <div className="catalog-card-meta">
                            <span>Serves {cake.serves}</span>
                            <strong>{formatCurrency(cake.price)}</strong>
                          </div>
                        </div>

                        <div className="catalog-card-actions">
                          <button
                            type="button"
                            className={`toggle-storefront-btn ${isPublished ? 'active' : 'draft'}`}
                            onClick={() => handleToggleCakeStatus(cake)}
                          >
                            {isPublished ? 'Active (Click to Draft)' : 'Draft (Click to Publish)'}
                          </button>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <button
                              type="button"
                              className="system-button secondary compact"
                              onClick={() => startEditCake(cake)}
                              title="Edit product cake details and image"
                            >
                              <Pencil size={13} /> Edit
                            </button>
                            <Link to="/cakes" className="system-button ghost compact">
                              Storefront →
                            </Link>
                            <button
                              type="button"
                              className="system-button danger compact"
                              onClick={() => handleDeleteCake(cake.id)}
                              title="Delete cake"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Edit Product Cake Modal */}
              {editingCake && (
                <div className="order-design-backdrop" role="presentation" onMouseDown={() => setEditingCake(null)}>
                  <div
                    style={{
                      background: '#fff',
                      padding: 24,
                      borderRadius: 16,
                      maxWidth: 640,
                      width: '100%',
                      maxHeight: '90vh',
                      overflowY: 'auto',
                      boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                    }}
                    role="dialog"
                    aria-modal="true"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <h3 style={{ margin: '0 0 4px 0', fontSize: 20, color: '#2b1712' }}>Edit Product Cake</h3>
                    <p style={{ margin: '0 0 16px 0', fontSize: 13, color: 'var(--portal-muted)' }}>
                      Update product details, pricing, tags, categories, display order, or replace its photograph.
                    </p>

                    <form onSubmit={handleSaveEditCake} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                      <div className="system-field">
                        <label>Cake Name *</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editCakeName}
                          onChange={(e) => setEditCakeName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="system-field">
                        <label>Price (LKR) *</label>
                        <input
                          type="number"
                          min="0"
                          step="50"
                          className="system-input"
                          value={editCakePrice}
                          onChange={(e) => setEditCakePrice(e.target.value)}
                          required
                        />
                      </div>
                      <div className="system-field">
                        <label>Category</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editCakeCategory}
                          onChange={(e) => setEditCakeCategory(e.target.value)}
                        />
                      </div>
                      <div className="system-field">
                        <label>Occasion</label>
                        <select
                          className="system-select"
                          value={editCakeOccasion}
                          onChange={(e) => setEditCakeOccasion(e.target.value)}
                        >
                          <option value="birthday">Birthday</option>
                          <option value="wedding">Wedding</option>
                          <option value="anniversary">Anniversary</option>
                          <option value="baby_shower">Baby Shower</option>
                          <option value="corporate">Corporate</option>
                          <option value="custom">Custom Celebrations</option>
                        </select>
                      </div>
                      <div className="system-field">
                        <label>Serves</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editCakeServes}
                          onChange={(e) => setEditCakeServes(e.target.value)}
                        />
                      </div>
                      <div className="system-field">
                        <label>Tag / Badge</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editCakeTag}
                          onChange={(e) => setEditCakeTag(e.target.value)}
                        />
                      </div>
                      <div className="system-field">
                        <label>Status</label>
                        <select
                          className="system-select"
                          value={editCakeStatus}
                          onChange={(e) => setEditCakeStatus(e.target.value as 'draft' | 'published' | 'archived')}
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                      <div className="system-field">
                        <label>Display Order</label>
                        <input
                          type="number"
                          className="system-input"
                          value={editCakeDisplayOrder}
                          onChange={(e) => setEditCakeDisplayOrder(e.target.value)}
                        />
                      </div>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Description</label>
                        <textarea
                          className="system-input"
                          rows={3}
                          value={editCakeDesc}
                          onChange={(e) => setEditCakeDesc(e.target.value)}
                        />
                      </div>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Replace Photographic Asset (Optional)</label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="system-input"
                          onChange={(e) => setEditCakeFile(e.target.files?.[0] || null)}
                        />
                        <small style={{ fontSize: 11, color: '#8d7870' }}>
                          Leave blank to preserve existing image. Uploading a new file safely updates the photo on server.
                        </small>
                      </div>
                      <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 20, alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={editCakeFeatured}
                            onChange={(e) => setEditCakeFeatured(e.target.checked)}
                          />
                          <strong>Featured on Landing Page</strong>
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={editCakeAvailable}
                            onChange={(e) => setEditCakeAvailable(e.target.checked)}
                          />
                          <strong>Available for Ordering</strong>
                        </label>
                      </div>
                      <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                        <button
                          type="button"
                          className="system-button secondary"
                          onClick={() => setEditingCake(null)}
                        >
                          Cancel
                        </button>
                        <button type="submit" className="system-button primary">
                          Save Cake Changes
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </Panel>
          )}

          {/* Sub-Tab 2: Inspiration Gallery Moderation & Creation */}
          {catalogSubTab === 'gallery' && (
            <Panel
              title="Cake Inspiration Gallery Moderation"
              description="Review customer submissions, create in-house showcase designs, and manage public publication."
              action={
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    className="system-select compact"
                    value={galleryFilter}
                    onChange={(e) => setGalleryFilter(e.target.value)}
                  >
                    <option value="all">All Designs ({galleryItems.length})</option>
                    <option value="submitted">Pending Review ({pendingGalleryCount})</option>
                    <option value="approved">Approved</option>
                    <option value="published">Published Live</option>
                    <option value="rejected">Rejected</option>
                    <option value="draft">Draft / Unpublished</option>
                  </select>
                  <button
                    type="button"
                    className="system-button primary compact"
                    onClick={() => setIsCreatingGallery(true)}
                  >
                    <Plus size={14} /> Add In-House Design
                  </button>
                </div>
              }
            >
              {loading ? (
                <LoadingState />
              ) : filteredGalleryItems.length === 0 ? (
                <EmptyState
                  title="No gallery items found"
                  description="No customer designs or showcase items match the selected moderation filter."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {filteredGalleryItems.map((item) => {
                    const isSubmitted = item.status === 'submitted';
                    const isApproved = item.status === 'approved';
                    const isPublished = item.status === 'published';
                    const isDraft = item.status === 'draft' || item.status === 'unpublished';

                    const statusBadgeColors = {
                      submitted: { bg: '#fff3cd', color: '#856404', border: '#ffeeba' },
                      approved: { bg: '#cce5ff', color: '#004085', border: '#b8daff' },
                      published: { bg: '#d4edda', color: '#155724', border: '#c3e6cb' },
                      rejected: { bg: '#f8d7da', color: '#721c24', border: '#f5c6cb' },
                      withdrawn: { bg: '#e2e3e5', color: '#383d41', border: '#d6d8db' },
                      unpublished: { bg: '#e2e3e5', color: '#383d41', border: '#d6d8db' },
                      draft: { bg: '#e2e3e5', color: '#383d41', border: '#d6d8db' },
                    }[item.status] || { bg: '#eee', color: '#333', border: '#ccc' };

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '120px 1fr auto',
                          gap: 16,
                          padding: 16,
                          background: '#fff',
                          border: '1px solid var(--portal-line)',
                          borderRadius: 14,
                          alignItems: 'center',
                        }}
                      >
                        {/* Thumbnail */}
                        <div
                          style={{
                            width: 120,
                            height: 90,
                            borderRadius: 10,
                            overflow: 'hidden',
                            background: '#f8ece6',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <CakeImage
                            cake={{ id: item.id, name: item.title, image_url: item.image_url }}
                            className="w-full h-full object-cover"
                            alt={item.title}
                          />
                        </div>

                        {/* Details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 15, color: '#2b1712' }}>{item.title}</strong>
                            <span
                              style={{
                                background: statusBadgeColors.bg,
                                color: statusBadgeColors.color,
                                border: `1px solid ${statusBadgeColors.border}`,
                                borderRadius: 99,
                                padding: '2px 8px',
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: 'capitalize',
                              }}
                            >
                              {item.status}
                            </span>
                            <span className="system-tag">{item.occasion || item.category || 'Celebration'}</span>
                            <span
                              style={{
                                fontSize: 11,
                                color: item.source_type === 'customer_design' ? '#2563eb' : '#7c3aed',
                                fontWeight: 700,
                                background: item.source_type === 'customer_design' ? '#eff6ff' : '#f5f3ff',
                                padding: '2px 6px',
                                borderRadius: 4,
                              }}
                            >
                              {item.source_type === 'customer_design' ? 'Customer Creation' : 'Cakelytix Design'}
                            </span>
                            {item.featured && (
                              <span style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                                Featured
                              </span>
                            )}
                          </div>

                          <p style={{ margin: 0, fontSize: 12, color: 'var(--portal-muted)' }}>
                            {item.short_description || 'No caption provided.'}
                          </p>

                          {item.inscriptions && item.inscriptions.length > 0 && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                              {item.inscriptions.map((text, idx) => (
                                <span
                                  key={idx}
                                  style={{
                                    fontSize: 10,
                                    background: '#f2eae5',
                                    color: '#5a3d31',
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontStyle: 'italic',
                                  }}
                                >
                                  "{text}"
                                </span>
                              ))}
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: 14, fontSize: 11, color: '#887', marginTop: 4 }}>
                            {item.submitter_name && (
                              <span>
                                By: <strong>{item.submitter_name}</strong> {item.submitter_email ? `(${item.submitter_email})` : ''}
                              </span>
                            )}
                            <span>Submitted: {new Date(item.created_at).toLocaleDateString()}</span>
                            {item.published_at && (
                              <span>Published: {new Date(item.published_at).toLocaleDateString()}</span>
                            )}
                          </div>

                          {item.rejection_reason && (
                            <div
                              style={{
                                marginTop: 4,
                                fontSize: 11,
                                color: '#b91c1c',
                                background: '#fef2f2',
                                padding: '4px 8px',
                                borderRadius: 6,
                              }}
                            >
                              <strong>Rejection reason:</strong> {item.rejection_reason}
                            </div>
                          )}
                        </div>

                        {/* Moderation Actions */}
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {isSubmitted && (
                            <>
                              <button
                                type="button"
                                className="system-button secondary compact"
                                onClick={() => handleApproveGalleryItem(item.id)}
                                title="Approve without publishing immediately"
                              >
                                <Check size={14} /> Approve
                              </button>
                              <button
                                type="button"
                                className="system-button primary compact"
                                onClick={() => handlePublishGalleryItem(item.id)}
                                title="Snapshot and publish immediately to public gallery"
                              >
                                <Upload size={14} /> Publish Snapshot
                              </button>
                              <button
                                type="button"
                                className="system-button danger compact"
                                onClick={() => {
                                  setRejectId(item.id);
                                  setRejectReason('');
                                }}
                                title="Reject submission"
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </>
                          )}

                          {isApproved && (
                            <>
                              <button
                                type="button"
                                className="system-button primary compact"
                                onClick={() => handlePublishGalleryItem(item.id)}
                                title="Snapshot and publish to public gallery"
                              >
                                <Upload size={14} /> Publish Snapshot
                              </button>
                              <button
                                type="button"
                                className="system-button danger compact"
                                onClick={() => {
                                  setRejectId(item.id);
                                  setRejectReason('');
                                }}
                                title="Reject design"
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </>
                          )}

                          {isPublished && (
                            <button
                              type="button"
                              className="system-button secondary compact"
                              onClick={() => handleUnpublishGalleryItem(item.id)}
                              title="Remove from public gallery"
                            >
                              Unpublish
                            </button>
                          )}

                          {isDraft && (
                            <button
                              type="button"
                              className="system-button primary compact"
                              onClick={() => handlePublishGalleryItem(item.id)}
                              title="Publish this design to public gallery"
                            >
                              <Upload size={14} /> Publish
                            </button>
                          )}

                          <button
                            type="button"
                            className="system-button secondary compact"
                            onClick={() => startEditGallery(item)}
                            title="Edit metadata and replace image"
                          >
                            <Pencil size={13} /> Edit
                          </button>

                          <button
                            type="button"
                            className="system-button danger compact"
                            onClick={() => handleDeleteGalleryItem(item.id)}
                            title="Delete gallery record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Create In-House Admin Gallery Modal */}
              {isCreatingGallery && (
                <div className="order-design-backdrop" role="presentation" onMouseDown={() => setIsCreatingGallery(false)}>
                  <div
                    style={{
                      background: '#fff',
                      padding: 24,
                      borderRadius: 16,
                      maxWidth: 580,
                      width: '100%',
                      maxHeight: '90vh',
                      overflowY: 'auto',
                      boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                    }}
                    role="dialog"
                    aria-modal="true"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <h3 style={{ margin: '0 0 4px 0', fontSize: 20, color: '#2b1712' }}>Create In-House Gallery Design</h3>
                    <p style={{ margin: '0 0 16px 0', fontSize: 13, color: 'var(--portal-muted)' }}>
                      Upload an administrator-crafted 2D design to feature in the public Inspiration Gallery as a "Cakelytix Design".
                    </p>

                    <form onSubmit={handleCreateAdminGallery} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Design Title *</label>
                        <input
                          type="text"
                          className="system-input"
                          placeholder="e.g. Celestial Starlight Velvet"
                          value={newGalleryTitle}
                          onChange={(e) => setNewGalleryTitle(e.target.value)}
                          required
                        />
                      </div>
                      <div className="system-field">
                        <label>Occasion</label>
                        <select
                          className="system-select"
                          value={newGalleryOccasion}
                          onChange={(e) => setNewGalleryOccasion(e.target.value)}
                        >
                          <option value="birthday">Birthday</option>
                          <option value="wedding">Wedding</option>
                          <option value="anniversary">Anniversary</option>
                          <option value="celebration">Celebration</option>
                          <option value="custom">Custom</option>
                        </select>
                      </div>
                      <div className="system-field">
                        <label>Category</label>
                        <input
                          type="text"
                          className="system-input"
                          placeholder="e.g. tiered, floral, modern"
                          value={newGalleryCategory}
                          onChange={(e) => setNewGalleryCategory(e.target.value)}
                        />
                      </div>
                      <div className="system-field">
                        <label>Initial Status</label>
                        <select
                          className="system-select"
                          value={newGalleryStatus}
                          onChange={(e) => setNewGalleryStatus(e.target.value as 'published' | 'draft')}
                        >
                          <option value="published">Publish Live</option>
                          <option value="draft">Save as Draft / Unpublished</option>
                        </select>
                      </div>
                      <div className="system-field">
                        <label>Display Order</label>
                        <input
                          type="number"
                          className="system-input"
                          value={newGalleryOrder}
                          onChange={(e) => setNewGalleryOrder(e.target.value)}
                        />
                      </div>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Image Upload * (JPEG, PNG, or WebP)</label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="system-input"
                          onChange={(e) => setNewGalleryFile(e.target.files?.[0] || null)}
                          required
                        />
                      </div>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Short Description / Caption</label>
                        <textarea
                          className="system-input"
                          rows={2}
                          placeholder="Brief description of the design aesthetic or decorative details..."
                          value={newGalleryDesc}
                          onChange={(e) => setNewGalleryDesc(e.target.value)}
                        />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={newGalleryFeatured}
                            onChange={(e) => setNewGalleryFeatured(e.target.checked)}
                          />
                          <strong>Feature prominently in Inspiration Gallery</strong>
                        </label>
                      </div>
                      <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                        <button
                          type="button"
                          className="system-button secondary"
                          onClick={() => setIsCreatingGallery(false)}
                        >
                          Cancel
                        </button>
                        <button type="submit" className="system-button primary">
                          Create Gallery Item
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Edit Gallery Item Modal */}
              {editingGalleryItem && (
                <div className="order-design-backdrop" role="presentation" onMouseDown={() => setEditingGalleryItem(null)}>
                  <div
                    style={{
                      background: '#fff',
                      padding: 24,
                      borderRadius: 16,
                      maxWidth: 580,
                      width: '100%',
                      maxHeight: '90vh',
                      overflowY: 'auto',
                      boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                    }}
                    role="dialog"
                    aria-modal="true"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <h3 style={{ margin: '0 0 4px 0', fontSize: 20, color: '#2b1712' }}>Edit Gallery Item</h3>
                    <p style={{ margin: '0 0 16px 0', fontSize: 13, color: 'var(--portal-muted)' }}>
                      Update design metadata, display order, or replace the showcase image.
                    </p>

                    <form onSubmit={handleSaveEditGallery} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Design Title *</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editGalleryTitle}
                          onChange={(e) => setEditGalleryTitle(e.target.value)}
                          required
                        />
                      </div>
                      <div className="system-field">
                        <label>Occasion</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editGalleryOccasion}
                          onChange={(e) => setEditGalleryOccasion(e.target.value)}
                        />
                      </div>
                      <div className="system-field">
                        <label>Category</label>
                        <input
                          type="text"
                          className="system-input"
                          value={editGalleryCategory}
                          onChange={(e) => setEditGalleryCategory(e.target.value)}
                        />
                      </div>
                      <div className="system-field">
                        <label>Status</label>
                        <select
                          className="system-select"
                          value={editGalleryStatus}
                          onChange={(e) => setEditGalleryStatus(e.target.value)}
                        >
                          <option value="published">Published</option>
                          <option value="draft">Draft</option>
                          <option value="approved">Approved</option>
                          <option value="submitted">Submitted</option>
                          <option value="unpublished">Unpublished</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <div className="system-field">
                        <label>Display Order</label>
                        <input
                          type="number"
                          className="system-input"
                          value={editGalleryOrder}
                          onChange={(e) => setEditGalleryOrder(e.target.value)}
                        />
                      </div>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Replace Image (Optional)</label>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="system-input"
                          onChange={(e) => setEditGalleryFile(e.target.files?.[0] || null)}
                        />
                        <small style={{ fontSize: 11, color: '#8d7870' }}>
                          Leave empty to keep existing image.
                        </small>
                      </div>
                      <div className="system-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Short Description</label>
                        <textarea
                          className="system-input"
                          rows={2}
                          value={editGalleryDesc}
                          onChange={(e) => setEditGalleryDesc(e.target.value)}
                        />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={editGalleryFeatured}
                            onChange={(e) => setEditGalleryFeatured(e.target.checked)}
                          />
                          <strong>Featured in gallery showcase</strong>
                        </label>
                      </div>
                      <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                        <button
                          type="button"
                          className="system-button secondary"
                          onClick={() => setEditingGalleryItem(null)}
                        >
                          Cancel
                        </button>
                        <button type="submit" className="system-button primary">
                          Save Changes
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Rejection Dialog */}
              {rejectId !== null && (
                <div
                  className="order-design-backdrop"
                  role="presentation"
                  onMouseDown={() => setRejectId(null)}
                >
                  <div
                    style={{
                      background: '#fff',
                      padding: 24,
                      borderRadius: 16,
                      maxWidth: 480,
                      width: '100%',
                      boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                    }}
                    role="dialog"
                    aria-modal="true"
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <h3 style={{ margin: '0 0 8px 0', fontSize: 18, color: '#2b1712' }}>Reject Gallery Submission</h3>
                    <p style={{ margin: '0 0 16px 0', fontSize: 13, color: 'var(--portal-muted)' }}>
                      Provide an optional reason for the rejection. This is visible to staff and customers.
                    </p>
                    <div className="system-field">
                      <label>Rejection Reason</label>
                      <textarea
                        className="system-input"
                        rows={3}
                        placeholder="e.g. Image resolution insufficient or caption contains inappropriate language"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
                      <button
                        type="button"
                        className="system-button secondary"
                        onClick={() => setRejectId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="system-button danger"
                        onClick={() => handleRejectGalleryItem(rejectId)}
                      >
                        Confirm Rejection
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </Panel>
          )}

          {/* Sub-Tab 3: 3D Sculpted Templates */}
          {catalogSubTab === 'templates' && (
            <Panel
              title="3D Sculpted Template Presets (GLB Assets)"
              description="Active Three.js procedural & sculpt meshes available in the Customer 3D Design Studio."
            >
              <div className="system-table-wrap">
                <table className="system-table">
                  <thead>
                    <tr>
                      <th>Template Name</th>
                      <th>GLB Model File</th>
                      <th>Preset Base Price</th>
                      <th>3D Studio Integration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TEMPLATE_MODELS.map((tmpl) => (
                      <tr key={tmpl.id}>
                        <td>
                          <strong>{tmpl.label}</strong>
                        </td>
                        <td>
                          <code style={{ fontSize: 11, padding: '2px 6px', background: '#f4ece8', borderRadius: 4 }}>
                            {tmpl.modelPath}
                          </code>
                        </td>
                        <td>
                          <strong>{formatCurrency(tmpl.price)}</strong>
                        </td>
                        <td>
                          <span style={{ color: '#2b7a4b', fontWeight: 700, fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <CheckCircle2 size={13} /> Verified Asset
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 5: USER DIRECTORY & CRM
          ========================================================================= */}
      {activeTab === 'crm' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Panel
            title="Customer Directory & CRM Intelligence"
            description="Lifetime customer value, order history, and private staff relationship notes."
            action={
              <div className="search-box">
                <Search size={16} />
                <input
                  value={crmSearch}
                  onChange={(e) => setCrmSearch(e.target.value)}
                  placeholder="Search customer name, email, phone"
                />
              </div>
            }
          >
            {loading ? (
              <LoadingState />
            ) : filteredCustomers.length ? (
              <div className="system-table-wrap">
                <table className="system-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Contact Details</th>
                      <th>Lifetime Orders</th>
                      <th>Total Value</th>
                      <th>Internal CRM Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name || 'Valued Customer'}</strong>
                        </td>
                        <td>
                          <div>{c.email}</div>
                          <small className="table-sub">{c.phone || 'No phone on file'}</small>
                        </td>
                        <td>
                          <b>{c.total_orders}</b>
                        </td>
                        <td>
                          <strong>{formatCurrency(Number(c.lifetime_value || 0))}</strong>
                        </td>
                        <td>
                          <input
                            className="system-input compact"
                            defaultValue={c.notes || ''}
                            placeholder="Add private customer note…"
                            onBlur={(e) => saveCustomerNote(c.id, e.target.value)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No customers found" description="Try another search term." />
            )}
          </Panel>

          <Panel
            title="System User Accounts & Role Permissions"
            description="Staff and delivery partner access control with administrator protection."
          >
            {loading ? (
              <LoadingState />
            ) : systemUsers.length ? (
              <div className="system-table-wrap">
                <table className="system-table">
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Role Assignment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {systemUsers.map((u) => (
                      <tr key={u.id}>
                        <td>#{u.id}</td>
                        <td><strong>{u.name}</strong></td>
                        <td>{u.email}</td>
                        <td>
                          <span className={`role-badge role-${u.role}`}>{u.role.replace('_', ' ')}</span>
                        </td>
                        <td>
                          <select
                            className="system-select compact"
                            value={u.role}
                            onChange={(e) => handleUserRoleChange(u.id, e.target.value)}
                          >
                            <option value="customer">Customer</option>
                            <option value="staff">Bakery Staff</option>
                            <option value="delivery_partner">Delivery Partner</option>
                            <option value="admin">Administrator</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No users found" description="Registered accounts will be listed here." />
            )}
          </Panel>
        </div>
      )}

      {/* =========================================================================
          TAB 6: SYSTEM & SMS OUTBOX (Appendix V)
          ========================================================================= */}
      {activeTab === 'system' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {systemStatus && (
            <div className="system-grid system-grid-4">
              <StatCard
                label="Database Pool"
                value={`${systemStatus.database.totalConnections} connections`}
                detail={`${systemStatus.database.idleConnections} idle · ${systemStatus.database.waitingConnections} queue`}
                icon={<Database />}
              />
              <StatCard
                label="SMS Delivery Rate"
                value={`${systemStatus.outbox.sent_notifications} Sent`}
                detail={`${systemStatus.outbox.pending_notifications} Pending · ${systemStatus.outbox.failed_notifications} Failed`}
                icon={<Radio />}
              />
              <StatCard
                label="Active Deliveries"
                value={`${systemStatus.deliveries.out_for_delivery} On Road`}
                detail={`${systemStatus.deliveries.unassigned} waiting driver assignment`}
                icon={<Truck />}
              />
              <StatCard
                label="Node.js Engine"
                value={`${systemStatus.server.memoryUsageMB} MB`}
                detail={`Uptime: ${Math.floor(systemStatus.server.uptimeSeconds / 60)}m (${systemStatus.server.nodeVersion})`}
                icon={<Server />}
              />
            </div>
          )}

          <Panel
            title="Notify.lk SMS & Email Outbox Monitor (Appendix V)"
            description="Live transactional SMS delivery logs, retry attempts, and gateway error reports."
            action={
              <div style={{ display: 'flex', gap: 8 }}>
                <select
                  className="system-select compact"
                  value={outboxStatusFilter}
                  onChange={(e) => setOutboxStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="Sent">Sent</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>
            }
          >
            {loading ? (
              <LoadingState />
            ) : filteredOutbox.length ? (
              <div className="system-table-wrap">
                <table className="system-table">
                  <thead>
                    <tr>
                      <th>Outbox ID</th>
                      <th>Recipient</th>
                      <th>Channel</th>
                      <th>Template</th>
                      <th>Status</th>
                      <th>Attempts</th>
                      <th>Sent At</th>
                      <th>Error / Gateway Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOutbox.map((item) => (
                      <tr key={item.id}>
                        <td><strong>#{item.id}</strong></td>
                        <td>
                          <div>
                            <strong>{item.recipient}</strong>
                            {item.user_name && <small className="table-sub">{item.user_name}</small>}
                          </div>
                        </td>
                        <td>
                          <span style={{ textTransform: 'uppercase', fontSize: 11, fontWeight: 700 }}>
                            {item.channel}
                          </span>
                        </td>
                        <td>
                          <code style={{ fontSize: 11 }}>{item.template}</code>
                        </td>
                        <td>
                          <span className={`outbox-status-badge ${item.status.toLowerCase()}`}>
                            {item.status === 'Sent' && <CheckCircle2 size={12} />}
                            {item.status === 'Pending' && <Clock3 size={12} />}
                            {item.status === 'Failed' && <AlertTriangle size={12} />}
                            {item.status}
                          </span>
                        </td>
                        <td>{item.attempts}</td>
                        <td>
                          <small>{item.sent_at ? new Date(item.sent_at).toLocaleTimeString() : 'Pending'}</small>
                        </td>
                        <td>
                          {item.last_error ? (
                            <span style={{ color: '#b91c1c', fontSize: 11 }}>{item.last_error}</span>
                          ) : (
                            <span style={{ color: '#2b7a4b', fontSize: 11 }}>Delivered via Notify.lk</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No outbox records" description="Transactional messages will appear here." />
            )}
          </Panel>
        </div>
      )}
    </AppShell>
  );
}
