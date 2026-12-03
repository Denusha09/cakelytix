import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Cake, LockKeyhole } from 'lucide-react';
import { api } from '../lib/api';
import { ErrorBanner } from '../components/ui/SystemUi';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: params.get('token'), password }),
      });
      navigate('/login?passwordReset=1', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <section className="auth-visual">
        <Link to="/" className="auth-brand"><Cake /> Cakelytix</Link>
        <div className="auth-visual-copy"><h1>Create a new password.</h1><p>Choose at least eight characters and keep it private.</p></div>
      </section>
      <main className="auth-form-side">
        <div className="auth-card">
          <h2>Reset password</h2>
          {error && <ErrorBanner message={error} />}
          <form onSubmit={submit} className="auth-form">
            <div className="system-field"><label htmlFor="password">New password</label><div className="auth-input-wrap"><LockKeyhole size={17} /><input id="password" className="system-input" type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="new-password" /></div></div>
            <div className="system-field"><label htmlFor="confirm">Confirm password</label><div className="auth-input-wrap"><LockKeyhole size={17} /><input id="confirm" className="system-input" type="password" minLength={8} value={confirm} onChange={(event) => setConfirm(event.target.value)} required autoComplete="new-password" /></div></div>
            <button className="system-button auth-submit" disabled={loading}>{loading ? 'Updating…' : 'Update password'}</button>
          </form>
        </div>
      </main>
    </div>
  );
}
