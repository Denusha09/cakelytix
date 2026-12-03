import { useEffect, useState } from 'react';
import { Download, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell';
import { ErrorBanner, LoadingState, Panel } from '../../components/ui/SystemUi';
import { api, clearSession } from '../../lib/api';

type Profile = { name: string; email: string; phone: string; address: string };

export default function ProfilePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api<Profile>('/profile')
      .then((profile) => setForm(profile))
      .catch((err) => setError(err.message));
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setMessage('');
    try {
      const profile = await api<Profile>('/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: form.name, phone: form.phone, address: form.address }),
      });
      setForm(profile);
      setMessage('Your profile was saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    }
  };

  const exportData = async () => {
    try {
      const data = await api<object>('/profile/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'cakelytix-personal-data.json';
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : 'Export failed'); }
  };

  const remove = async () => {
    if (!confirm('Delete your Cakelytix admin account and anonymize your personal data? This cannot be undone.')) return;
    try {
      await api('/profile', { method: 'DELETE' });
      clearSession();
      navigate('/', { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Deletion failed'); }
  };

  return (
    <AppShell title="Profile & privacy" subtitle="Manage your administrator account information and personal data rights.">
      {error && <ErrorBanner message={error} />}
      {!form && !error ? <LoadingState /> : (
        <div className="system-grid profile-layout">
          <div>
            <Panel title="Personal information" description="Used for account identification and internal communication">
              <form className="auth-form" onSubmit={save}>
                <div className="system-form-grid">
                  <div className="system-field"><label>Full name</label><input className="system-input" value={form?.name || ''} onChange={(event) => setForm((value) => value && ({ ...value, name: event.target.value }))} required /></div>
                  <div className="system-field"><label>Email address</label><input className="system-input" value={form?.email || ''} disabled /></div>
                  <div className="system-field"><label>Phone number</label><input className="system-input" value={form?.phone || ''} onChange={(event) => setForm((value) => value && ({ ...value, phone: event.target.value }))} /></div>
                  <div className="system-field system-field-wide"><label>Address</label><textarea className="system-textarea" value={form?.address || ''} onChange={(event) => setForm((value) => value && ({ ...value, address: event.target.value }))} /></div>
                </div>
                <div className="form-actions"><button className="system-button"><Save size={16} /> Save changes</button>{message && <span className="success-message">{message}</span>}</div>
              </form>
            </Panel>
            <Panel title="Personal data controls" description="PDPA-aware access and deletion controls">
              <div className="privacy-actions"><button className="system-button secondary" onClick={exportData}><Download size={16} /> Export my data</button><button className="system-button danger" onClick={remove}><Trash2 size={16} /> Delete my account</button></div>
            </Panel>
          </div>
          <aside className="account-security-card"><ShieldCheck size={28} /><h3>Account security</h3><p>Your password is securely hashed, access is controlled by role, and your session automatically expires.</p><span>Protected account</span></aside>
        </div>
      )}
    </AppShell>
  );
}
