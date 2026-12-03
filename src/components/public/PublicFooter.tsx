import { ArrowUp, Cake } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BUSINESS } from '../../config/business';

export default function PublicFooter() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="clx-footer">
      <div className="clx-shell">
        <div className="clx-footer-main">
          <Link to="/" className="clx-footer-logo">
            <Cake size={24} />
            <span>Cakelytix</span>
          </Link>
          <p>
            Intelligent 3D cake design, verified bakery pricing, and connected delivery for celebrations made personal.
          </p>
          <button
            type="button"
            className="clx-back-top"
            onClick={scrollToTop}
            aria-label="Back to top"
          >
            <ArrowUp size={18} />
          </button>
        </div>

        <div className="clx-footer-links">
          <div>
            <span>Explore</span>
            <Link to="/cakes">Celebration Cakes</Link>
            <Link to="/how-it-works">How It Works</Link>
            <Link to="/contact">Contact & Help</Link>
          </div>
          <div>
            <span>Account</span>
            <Link to="/login">Sign In</Link>
            <Link to="/register">Create Account</Link>
            <Link to="/delivery-tracking">Track Live Delivery</Link>
          </div>
          <div>
            <span>Bakery Legal</span>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
            <Link to="/refund-policy">Refund & Quality Policy</Link>
            <Link to="/delivery-policy">Delivery Coverage</Link>
          </div>
        </div>

        <div className="clx-footer-bottom">
          <span>© {new Date().getFullYear()} Cakelytix Bakery Platform. All rights reserved.</span>
          <span>Delivering across {BUSINESS.deliveryArea}, Sri Lanka</span>
        </div>
      </div>
    </footer>
  );
}
