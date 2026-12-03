import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cake, Loader2, LockKeyhole, Mail, Sparkles, UserRound } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../lib/api';
import { ErrorBanner } from '../components/ui/SystemUi';

import type { Variants } from 'framer-motion';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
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

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setError('Name must be between 2 and 100 characters');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError('Password must be between 8 and 72 characters');
      return;
    }
    if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setError('Password must contain at least one letter and one number');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (!consent) {
      setError('You must give consent to proceed');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
          confirmPassword,
          consent,
        }),
      });
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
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
            <Sparkles size={13} /> Start creating in minutes
          </span>
          <h1>Your perfect cake starts here.</h1>
          <p>Create an account to save designs, place orders, earn rewards, and track every detail from studio to delivery.</p>
        </motion.div>
        <div className="auth-visual-foot">
          <small>Secure account · Transparent pricing · Live tracking</small>
        </div>
      </section>

      <main className="auth-form-side">
        <motion.div
          className="auth-card"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.h2 variants={itemVariants}>Create account</motion.h2>
          <motion.p className="auth-subtitle" variants={itemVariants}>
            Join Cakelytix and turn your idea into a celebration.
          </motion.p>

          <AnimatePresence>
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
              <label htmlFor="name">Full name</label>
              <div className="auth-input-wrap">
                <UserRound size={17} />
                <input
                  id="name"
                  className="system-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  required
                />
              </div>
            </motion.div>

            <motion.div className="system-field" variants={itemVariants}>
              <label htmlFor="email">Email address</label>
              <div className="auth-input-wrap">
                <Mail size={17} />
                <input
                  id="email"
                  className="system-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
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
                  minLength={8}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  required
                />
              </div>
            </motion.div>

            <motion.div className="system-field" variants={itemVariants}>
              <label htmlFor="confirmPassword">Confirm password</label>
              <div className="auth-input-wrap">
                <LockKeyhole size={17} />
                <input
                  id="confirmPassword"
                  className="system-input"
                  type="password"
                  minLength={8}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                />
              </div>
            </motion.div>

            <motion.label className="consent-check" variants={itemVariants}>
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
              />
              <span>I consent to the collection and use of my data for account, ordering, delivery, and recommendation purposes.</span>
            </motion.label>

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
                    <span>Creating account…</span>
                  </>
                ) : (
                  <span>Create my account</span>
                )}
              </motion.button>
            </motion.div>
          </form>

          <motion.p className="auth-footer" variants={itemVariants}>
            Already have an account? <Link to="/login">Sign in</Link>
          </motion.p>
          <motion.p className="auth-footer" variants={itemVariants}>
            <Link to="/" className="auth-back-link">← Back to website</Link>
          </motion.p>
        </motion.div>
      </main>
    </div>
  );
}
