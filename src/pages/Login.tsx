import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Cake, Loader2, LockKeyhole, Mail, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api, setSession, type SessionUser } from '../lib/api';
import { ErrorBanner } from '../components/ui/SystemUi';

import type { Variants } from 'framer-motion';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.08,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: 'easeOut' },
  },
};

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const session = await api<{ token: string; user: SessionUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(session);
      const from = (location.state as { from?: { pathname: string; search?: string } })?.from;
      const defaultDest =
        session.user.role === 'admin'
          ? '/admin-dashboard'
          : session.user.role === 'staff'
            ? '/staff-dashboard'
            : session.user.role === 'delivery_partner'
              ? '/delivery-partner'
              : '/customer-dashboard';
      const destination = from && session.user.role === 'customer' ? `${from.pathname}${from.search || ''}` : defaultDest;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <section className="auth-visual">
        <Link to="/" className="auth-brand">
          <Cake /> Cakelytix
        </Link>
        <motion.div
          className="auth-visual-copy"
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="auth-badge">
            <Sparkles size={13} /> Your bakery, beautifully organized
          </span>
          <h1>Welcome back to better celebrations.</h1>
          <p>Design custom cakes, follow every order, and keep your bakery experience in one polished workspace.</p>
        </motion.div>
        <div className="auth-visual-foot">
          <small>© 2026 Cakelytix · Crafted for modern bakeries</small>
        </div>
      </section>

      <main className="auth-form-side">
        <motion.div
          className="auth-card"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.h2 variants={itemVariants}>Sign in</motion.h2>
          <motion.p className="auth-subtitle" variants={itemVariants}>
            Enter your details to continue to your workspace.
          </motion.p>

          <AnimatePresence>
            {params.get('sessionExpired') === '1' && (
              <motion.div
                className="system-alert"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
              >
                Your session expired after the server update. Please sign in again.
              </motion.div>
            )}
            {params.get('passwordReset') === '1' && (
              <motion.div
                className="system-alert success"
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
              >
                Password updated. You can now sign in with your new password.
              </motion.div>
            )}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
              >
                <ErrorBanner message={error} />
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={submit} className="auth-form">
            <motion.div className="system-field" variants={itemVariants}>
              <label htmlFor="email">Email address</label>
              <div className="auth-input-wrap">
                <Mail size={17} />
                <input
                  id="email"
                  className="system-input"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </div>
            </motion.div>

            <motion.div className="system-field" variants={itemVariants}>
              <label htmlFor="password">Password</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={17} />
                <input
                  id="password"
                  className="system-input"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  required
                  autoComplete="current-password"
                />
              </div>
            </motion.div>

            <motion.p className="auth-footer" style={{ textAlign: 'right', marginTop: 2 }} variants={itemVariants}>
              <Link to="/forgot-password">Forgot password?</Link>
            </motion.p>

            <motion.div variants={itemVariants}>
              <motion.button
                whileHover={{ scale: 1.015, translateY: -1 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.15 }}
                className="system-button auth-submit"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="auth-spinner" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <span>Sign in securely</span>
                )}
              </motion.button>
            </motion.div>
          </form>

          <motion.p className="auth-footer" variants={itemVariants}>
            New to Cakelytix? <Link to="/register">Create an account</Link>
          </motion.p>
          <motion.p className="auth-footer" variants={itemVariants}>
            <Link to="/" className="auth-back-link">← Back to website</Link>
          </motion.p>
        </motion.div>
      </main>
    </div>
  );
}
