import { useState, useEffect, useMemo } from 'react';
import {
  Boxes,
  Plus,
  Minus,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  PackagePlus,
} from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingState, Panel } from '../ui/SystemUi';
import { api } from '../../lib/api';

export type InventoryItem = {
  id: number;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  min_threshold: number;
  last_restocked_at?: string;
  created_at?: string;
  updated_at?: string;
};

export default function BakeryInventoryPanel() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [restockingItem, setRestockingItem] = useState<InventoryItem | null>(null);
  const [restockAmount, setRestockAmount] = useState<number>(10);
  const [successMsg, setSuccessMsg] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadInventory = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api<InventoryItem[]>('/inventory');
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory stock');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const updateQuantity = async (id: number, delta: number) => {
    setUpdatingId(id);
    const prevItems = items;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const next = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
          return { ...item, quantity: next };
        }
        return item;
      })
    );

    try {
      const updated = await api<InventoryItem>(`/inventory/${id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ delta }),
      });
      setItems((prev) => prev.map((item) => (item.id === id ? updated : item)));
    } catch (err) {
      setItems(prevItems);
      setError(err instanceof Error ? err.message : 'Could not adjust quantity');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockingItem || restockAmount <= 0) return;
    const target = restockingItem;
    setRestockingItem(null);

    try {
      const updated = await api<InventoryItem>(`/inventory/${target.id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ delta: restockAmount }),
      });
      setItems((prev) => prev.map((item) => (item.id === target.id ? updated : item)));
      setSuccessMsg(`Restocked +${restockAmount} ${target.unit} for ${target.name}`);
      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restock item');
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || item.category.toLowerCase() === selectedCategory.toLowerCase();
      return matchesSearch && matchesCategory;
    });
  }, [items, search, selectedCategory]);

  const lowStockCount = items.filter((i) => i.quantity > 0 && i.quantity <= i.min_threshold).length;
  const outOfStockCount = items.filter((i) => i.quantity === 0).length;

  return (
    <div className="bakery-inventory-panel">
      {/* Inventory Stat Overview */}
      <div className="system-grid system-grid-4 inventory-stats-row">
        <div className="inventory-stat-card">
          <div className="stat-icon-wrap"><Boxes size={20} /></div>
          <div>
            <span>Total Tracked Items</span>
            <strong>{items.length} Supplies</strong>
          </div>
        </div>
        <div className="inventory-stat-card">
          <div className="stat-icon-wrap in-stock"><CheckCircle2 size={20} /></div>
          <div>
            <span>Healthy Stock</span>
            <strong>{Math.max(0, items.length - lowStockCount - outOfStockCount)} Items</strong>
          </div>
        </div>
        <div className="inventory-stat-card">
          <div className="stat-icon-wrap low-stock"><AlertTriangle size={20} /></div>
          <div>
            <span>Low Stock Re-order</span>
            <strong>{lowStockCount} Items</strong>
          </div>
        </div>
        <div className="inventory-stat-card">
          <div className="stat-icon-wrap out-of-stock"><XCircle size={20} /></div>
          <div>
            <span>Out of Stock</span>
            <strong>{outOfStockCount} Items</strong>
          </div>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {successMsg && <div className="system-alert success">{successMsg}</div>}

      <Panel
        title="Bakery Inventory & Raw Material Stock"
        description="Monitor ingredients, packaging, and decorating supplies with real-time stock thresholds."
        action={
          <button type="button" className="system-button secondary" onClick={loadInventory} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Live Stock
          </button>
        }
      >
        {/* Filter Toolbar */}
        <div className="dashboard-filter-bar inventory-filter-bar">
          <div className="search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredient or supply…"
            />
          </div>
          <select
            className="system-select compact"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="all">All Categories</option>
            <option value="baking">Baking & Flours</option>
            <option value="dairy">Dairy & Fats</option>
            <option value="decorating">Fondant & Decorating</option>
            <option value="packaging">Boxes & Structural</option>
          </select>
        </div>

        {/* Inventory Grid */}
        {loading ? (
          <LoadingState />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title="No matching inventory items"
            description="Try changing your search term or selecting a different category."
          />
        ) : (
          <div className="inventory-items-grid">
            {filteredItems.map((item) => {
              const isOutOfStock = item.quantity === 0;
              const isLowStock = !isOutOfStock && item.quantity <= item.min_threshold;

              return (
                <article
                  key={item.id}
                  className={`inventory-card ${isOutOfStock ? 'out-of-stock' : isLowStock ? 'low-stock' : 'in-stock'}`}
                >
                  <div className="inventory-card-head">
                    <span className="inventory-category-pill">{item.category}</span>
                    {isOutOfStock ? (
                      <span className="stock-badge out">Out of Stock</span>
                    ) : isLowStock ? (
                      <span className="stock-badge low">Low Stock Warning</span>
                    ) : (
                      <span className="stock-badge ok">In Stock</span>
                    )}
                  </div>

                  <h4 className="inventory-item-name">{item.name}</h4>

                  <div className="inventory-metric-row">
                    <div className="inventory-quantity-display">
                      <strong>{item.quantity}</strong>
                      <span>{item.unit}</span>
                    </div>
                    <small className="inventory-threshold">
                      Min Threshold: {item.min_threshold} {item.unit}
                    </small>
                  </div>

                  {/* Progress bar relative to double the threshold */}
                  <div className="inventory-progress-bar">
                    <div
                      className="inventory-progress-fill"
                      style={{
                        width: `${Math.min(100, Math.max(8, (item.quantity / (item.min_threshold * 2.5)) * 100))}%`,
                      }}
                    />
                  </div>

                  <div className="inventory-card-actions">
                    <div className="inventory-step-buttons">
                      <button
                        type="button"
                        className="inv-btn-step"
                        onClick={() => updateQuantity(item.id, -1)}
                        title="Consume 1 unit"
                        disabled={item.quantity <= 0 || updatingId === item.id}
                      >
                        <Minus size={13} />
                      </button>
                      <button
                        type="button"
                        className="inv-btn-step"
                        onClick={() => updateQuantity(item.id, 1)}
                        title="Add 1 unit"
                        disabled={updatingId === item.id}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="system-button ghost compact"
                      onClick={() => {
                        setRestockingItem(item);
                        setRestockAmount(item.min_threshold);
                      }}
                    >
                      <PackagePlus size={14} /> Restock
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Restock Modal */}
      {restockingItem && (
        <div className="order-design-backdrop" role="presentation" onMouseDown={() => setRestockingItem(null)}>
          <div
            className="inventory-restock-modal"
            role="dialog"
            aria-modal="true"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="restock-modal-head">
              <h3>Restock {restockingItem.name}</h3>
              <p>Current balance: {restockingItem.quantity} {restockingItem.unit}</p>
            </div>
            <form onSubmit={handleRestockSubmit}>
              <div className="system-field">
                <label>Add Quantity ({restockingItem.unit})</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  className="system-input"
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(Number(e.target.value))}
                  required
                />
              </div>

              {/* Quick preset chips */}
              <div className="restock-quick-chips">
                {[5, 10, 20, 50].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="restock-chip"
                    onClick={() => setRestockAmount(amt)}
                  >
                    +{amt} {restockingItem.unit}
                  </button>
                ))}
              </div>

              <div className="form-actions">
                <button type="submit" className="system-button">
                  Confirm Restock
                </button>
                <button
                  type="button"
                  className="system-button secondary"
                  onClick={() => setRestockingItem(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
