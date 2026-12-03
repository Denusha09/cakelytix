import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Cake, Menu, X } from 'lucide-react';
import { getSession, type SessionUser } from '../../lib/api';

type Session = { token: string; user: SessionUser };

function roleDashboard(session: Session | null) {
  if (session?.user.role === 'admin') return '/admin-dashboard';
  if (session?.user.role === 'staff') return '/staff-dashboard';
  if (session?.user.role === 'delivery_partner') return '/delivery-partner';
  return '/customer-dashboard';
}

export default function PublicHeader() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const session = getSession();
  const isCustomer = session?.user.role === 'customer';
  const studioPath = isCustomer ? '/customer/design-studio' : '/studio';
  const accountPath = session ? roleDashboard(session) : '/login';

  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Cakes', href: '/cakes' },
    { label: 'How it works', href: '/how-it-works' },
    { label: 'Contact', href: '/contact' },
  ] as const;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    document.body.classList.add('clx-menu-open');
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('a,button')];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('clx-menu-open');
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open]);

  return (
    <>
      <header className="clx-header">
      <nav className="clx-nav clx-shell" aria-label="Main navigation">
        <Link to="/" className="clx-logo" aria-label="Cakelytix home">
          <i><Cake size={20} /></i>
          <span>Cakelytix</span>
        </Link>

        <div className="clx-nav-links">
          {navLinks.map((link) => (
            <Link
              to={link.href}
              key={link.label}
              className={location.pathname === link.href ? 'is-active' : ''}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="clx-nav-actions">
          <Link to={accountPath} className="clx-account">
            {session ? 'Dashboard' : 'Login'}
          </Link>
          <Link to={studioPath} className="clx-nav-cta">
            Design a cake <ArrowUpRight size={15} />
          </Link>
          <button
            className="clx-menu-toggle"
            type="button"
            aria-label="Open navigation"
            aria-expanded={open}
            aria-controls="public-mobile-menu"
            onClick={() => setOpen(true)}
          >
            <Menu size={22} />
          </button>
        </div>
      </nav>
    </header>

    {/* Accessible Mobile Drawer Modal */}
    <div
      id="public-mobile-menu"
      className={`clx-mobile-menu${open ? ' is-open' : ''}`}
      aria-hidden={!open}
    >
      <div
        ref={dialogRef}
        className="clx-mobile-menu-inner"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        <div className="clx-mobile-top">
          <span>Menu</span>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X size={22} />
          </button>
        </div>

        <nav aria-label="Mobile navigation links">
          {navLinks.map((link, index) => (
            <Link
              to={link.href}
              key={link.label}
              className={location.pathname === link.href ? 'is-active' : ''}
              onClick={() => setOpen(false)}
            >
              <small>0{index + 1}</small>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="clx-mobile-actions">
          <Link to={accountPath} onClick={() => setOpen(false)}>
            {session ? 'Open dashboard' : 'Login'}
          </Link>
          <Link to={studioPath} onClick={() => setOpen(false)}>
            Design a cake <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  </>
  );
}
