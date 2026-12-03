import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Cake, Menu, X } from 'lucide-react';
import { getSession } from '../../lib/api';

const publicLinks = [
  { label: 'Home', href: '/' },
  { label: 'Cakes', href: '/cakes' },
  { label: 'How it works', href: '/how-it-works' },
  { label: 'Contact', href: '/contact' },
];


export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const session = getSession();
  const dashboard = session?.user.role === 'admin'
    ? '/admin-dashboard'
    : session?.user.role === 'staff'
      ? '/staff-dashboard'
      : session?.user.role === 'delivery_partner'
        ? '/delivery-partner'
        : '/customer-dashboard';
  const studio = session?.user.role === 'customer' ? '/customer/design-studio' : '/studio';

  return (
    <nav className="navbar" aria-label="Main navigation">
      <div className="container navbar-content">
        <Link to="/" className="logo" onClick={() => setMenuOpen(false)} aria-label="Cakelytix home">
          <span className="logo-icon"><Cake size={20} /></span>
          <span>Cakelytix</span>
        </Link>

        <div className="nav-links nav-links-desktop">
          {publicLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className={`nav-link${pathname === link.href ? ' active' : ''}`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="nav-actions">
          <Link to={session ? dashboard : '/login'} className="nav-account nav-signin">
            {session ? 'Dashboard' : 'Sign in'}
          </Link>
          <Link to={studio} className="btn btn-primary nav-cta">
            Design a cake
          </Link>
          <button
            type="button"
            className="nav-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="nav-mobile-menu">
          <div className="container nav-mobile-links">
            {publicLinks.map((link) => (
              <Link key={link.href} to={link.href} className="nav-mobile-link" onClick={() => setMenuOpen(false)}>
                {link.label}
              </Link>
            ))}
            <Link to={session ? dashboard : '/login'} className="btn btn-secondary" onClick={() => setMenuOpen(false)}>
              {session ? 'Open dashboard' : 'Sign in'}
            </Link>
            <Link to={studio} className="btn btn-primary" onClick={() => setMenuOpen(false)}>
              Design a cake
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
