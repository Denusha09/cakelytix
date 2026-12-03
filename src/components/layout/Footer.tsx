import { Link } from 'react-router-dom';
import { Cake, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BUSINESS } from '../../config/business';

const links = [
  { label: 'Home', to: '/' },
  { label: 'Cakes', to: '/cakes' },
  { label: 'How it works', to: '/how-it-works' },
  { label: 'Contact', to: '/contact' },
  { label: 'Track order', to: '/delivery-tracking' },
];

export default function Footer() {
  return (
    <footer className="footer simple-footer">
      <div className="container simple-footer-inner">
        <div className="simple-footer-main">
          <Link to="/" className="simple-footer-brand">
            <span className="simple-footer-logo"><Cake size={20} /></span>
            <span>{BUSINESS.name}</span>
          </Link>

          <nav className="simple-footer-links" aria-label="Footer navigation">
            {links.map((link) => (
              <Link to={link.to} key={link.label}>{link.label}</Link>
            ))}
          </nav>
        </div>

        <div className="simple-footer-contact">
          <a href={`tel:${BUSINESS.phoneHref}`}><Phone size={15} /> {BUSINESS.phone}</a>
          <a href={`mailto:${BUSINESS.adminEmail}`}><Mail size={15} /> {BUSINESS.adminEmail}</a>
          <span><Clock size={15} /> Daily, 8:00 AM - 8:00 PM</span>
          <span><MapPin size={15} /> {BUSINESS.deliveryArea}</span>
        </div>

        <div className="simple-footer-bottom">
          <span>&copy; 2026 {BUSINESS.name}. All rights reserved.</span>
          <span>Custom cakes, designed your way.</span>
        </div>
      </div>
    </footer>
  );
}
