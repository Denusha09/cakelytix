import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cake, Mail } from 'lucide-react';
import { api } from '../lib/api';
import { ErrorBanner } from '../components/ui/SystemUi';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setToken('');
    setLoading(true);
    try {
      const result = await api<{ message: string; developmentToken?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(result.message);
      setToken(result.developmentToken || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reset');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <section className="auth-visual">
        <Link to="/" className="auth-brand"><Cake /> Cakelytix</Link>
        <div className="auth-visual-copy">
          <h1>Let’s get you back in.</h1>
          <p>Enter your registered email and we’ll create a secure, time-limited password reset.</p>
        </div>
      </section>
      <main className="auth-form-side">
        <div className="auth-card">
          <h2>Forgot password</h2>
          <p className="auth-subtitle">Reset links expire after 30 minutes.</p>
          {error && <ErrorBanner message={error} />}
          {message && <div className="system-alert success">{message}</div>}
          {token && (
            <div className="system-alert success">
              <strong>Demo reset link ready.</strong>
              <p><Link to={`/reset-password?token=${token}`}>Continue to reset password</Link></p>
            </div>
          )}
          <form onSubmit={submit} className="auth-form">
            <div className="system-field">
              <label htmlFor="email">Email address</label>
              <div className="auth-input-wrap">
                <Mail size={17} />
                <input id="email" className="system-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
              </div>
            </div>
            <button className="system-button auth-submit" disabled={loading}>{loading ? 'Preparing reset…' : 'Reset my password'}</button>
          </form>
          <p className="auth-footer"><Link to="/login">← Back to sign in</Link></p>
        </div>
      </main>
    </div>
  );
}
