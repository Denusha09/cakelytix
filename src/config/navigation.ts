export type NavLink = {
  label: string;
  path: string;
};

/** Navbar pages only — each link goes to its own route, not landing sections. */
export const mainNavLinks: NavLink[] = [
  { label: 'Customer Dashboard', path: '/customer-dashboard' },
  { label: 'Orders', path: '/orders' },
  { label: 'Delivery Tracking', path: '/delivery-tracking' },
  { label: 'Admin Dashboard', path: '/admin-dashboard' },
  { label: 'Home', path: '/' },
  { label: 'Features', path: '/features' },
  { label: 'Design Studio', path: '/studio' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'Contact', path: '/contact' },
];
