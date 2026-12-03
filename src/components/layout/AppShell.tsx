import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Boxes,
  Cake,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Palette,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sliders,
  Star,
  Truck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { clearSession, getSession, type Role } from '../../lib/api';

const navigation: Record<Role, { label: string; to: string; icon: typeof Cake }[]> = {
  customer: [
    { label: 'Dashboard Overview', to: '/customer-dashboard?tab=overview', icon: LayoutDashboard },
    { label: 'My Orders & Tracking', to: '/customer-dashboard?tab=orders', icon: Package },
    { label: 'Saved 3D Designs', to: '/customer-dashboard?tab=designs', icon: Cake },
    { label: 'Loyalty & Rewards', to: '/customer-dashboard?tab=loyalty', icon: Award },
    { label: 'Profile & Preferences', to: '/customer-dashboard?tab=profile', icon: Settings },
    { label: '3D Studio Canvas', to: '/customer/design-studio', icon: Palette },
    { label: 'My Cart', to: '/customer/cart', icon: ShoppingCart },
  ],
  delivery_partner: [
    { label: 'Active Deliveries', to: '/delivery-partner?tab=active', icon: Truck },
    { label: "Today's Route & Map", to: '/delivery-partner?tab=route', icon: MapPin },
    { label: 'Delivery History', to: '/delivery-partner?tab=history', icon: CheckCircle2 },
    { label: 'GPS Telemetry & Safety', to: '/delivery-partner?tab=telemetry', icon: ShieldCheck },
  ],
  staff: [
    { label: 'Active Queue & Batches', to: '/staff-dashboard?tab=queue', icon: ClipboardList },
    { label: 'Production Schedule', to: '/staff-dashboard?tab=schedule', icon: Calendar },
    { label: 'Bakery Inventory & Stock', to: '/staff-dashboard?tab=inventory', icon: Boxes },
    { label: 'Customer Reviews', to: '/staff-dashboard?tab=reviews', icon: Star },
    { label: 'Orders', to: '/orders', icon: ClipboardList },
    { label: 'Delivery', to: '/delivery-tracking', icon: Truck },
  ],
  admin: [
    { label: 'Executive Overview', to: '/admin-dashboard?tab=overview', icon: LayoutDashboard },
    { label: 'Order Oversight', to: '/admin-dashboard?tab=orders', icon: ShoppingBag },
    { label: 'Pricing Rules Engine', to: '/admin-dashboard?tab=pricing', icon: Sliders },
    { label: 'Cake Catalog & 3D Assets', to: '/admin-dashboard?tab=catalog', icon: Layers },
    { label: 'User Directory & CRM', to: '/admin-dashboard?tab=crm', icon: Users },
    { label: 'System & SMS Outbox', to: '/admin-dashboard?tab=system', icon: Activity },
    { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Profile', to: '/admin/profile', icon: UserRound },
  ],
};

export default function AppShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const session = getSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  if (!session) return null;
  const logout = () => {
    clearSession();
    navigate('/login', { replace: true });
  };

  const isLinkActive = (to: string) => {
    const [toPath, toQuery] = to.split('?');
    if (location.pathname !== toPath) return false;

    if (toQuery) {
      const targetParams = new URLSearchParams(toQuery);
      const currentParams = new URLSearchParams(location.search);
      for (const [key, val] of targetParams.entries()) {
        const currentVal = currentParams.get(key);
        if (toPath === '/staff-dashboard' && key === 'tab' && val === 'queue') {
          if (!currentVal || currentVal === 'queue') continue;
          return false;
        }
        if (toPath === '/delivery-partner' && key === 'tab' && val === 'active') {
          if (!currentVal || currentVal === 'active') continue;
          return false;
        }
        if (toPath === '/admin-dashboard' && key === 'tab' && val === 'overview') {
          if (!currentVal || currentVal === 'overview') continue;
          return false;
        }
        if (toPath === '/customer-dashboard' && key === 'tab' && val === 'overview') {
          if (!currentVal || currentVal === 'overview') continue;
          return false;
        }
        if (currentVal !== val) return false;
      }
      return true;
    }

    if (toPath === '/staff-dashboard') {
      const currentTab = new URLSearchParams(location.search).get('tab');
      return !currentTab || currentTab === 'queue';
    }

    if (toPath === '/delivery-partner') {
      const currentTab = new URLSearchParams(location.search).get('tab');
      return !currentTab || currentTab === 'active';
    }

    if (toPath === '/admin-dashboard') {
      const currentTab = new URLSearchParams(location.search).get('tab');
      return !currentTab || currentTab === 'overview';
    }

    if (toPath === '/customer-dashboard') {
      const currentTab = new URLSearchParams(location.search).get('tab');
      return !currentTab || currentTab === 'overview';
    }

    return true;
  };

  return (
    <div className="portal-shell">
      <aside className={`portal-sidebar ${open ? 'is-open' : ''}`}>
        <div className="portal-brand">
          <Link to="/">
            <span className="portal-brand-icon"><Cake size={21} /></span>
            <span>Cakelytix<small>Bakery OS</small></span>
          </Link>
          <button onClick={() => setOpen(false)} className="portal-mobile-close" aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <nav className="portal-nav" aria-label="Dashboard navigation">
          <p className="portal-nav-label">Workspace</p>
          {navigation[session.user.role].map(({ label, to, icon: Icon }) => {
            const active = isLinkActive(to);
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={`portal-nav-link ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="portal-sidebar-foot">
          <div className="portal-user-avatar">{session.user.name.slice(0, 2).toUpperCase()}</div>
          <div className="portal-user-copy">
            <strong>{session.user.name}</strong>
            <span>{session.user.role}</span>
          </div>
          <button onClick={logout} aria-label="Sign out" className="portal-logout">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {open && <button className="portal-overlay" onClick={() => setOpen(false)} aria-label="Close navigation" />}
      <main className="portal-main">
        <header className="portal-topbar">
          <button className="portal-menu" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={21} />
          </button>
          <div>
            <span className="portal-eyebrow">{session.user.role} workspace</span>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="portal-actions">{actions}</div>}
        </header>
        <div className="portal-content">{children}</div>
      </main>
    </div>
  );
}
