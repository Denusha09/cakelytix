import { useEffect, useState } from 'react';
import { Download, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell';
import { ErrorBanner, LoadingState, Panel } from '../../components/ui/SystemUi';
import { api, clearSession } from '../../lib/api';

type Profile = { name: string; email: string; phone: string; address: string };
type Preferences = { occasion: string; flavor: string; dietaryNeeds: string };

export default function ProfilePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<Profile | null>(null);
  const [prefs, setPrefs] = useState<Preferences>({ occasion: '', flavor: '', dietaryNeeds: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    Promise.all([api<Profile>('/profile'), api<Preferences>('/preferences')])
      .then(([profile, preferences]) => { setForm(profile); setPrefs(preferences); })
      .catch((err) => setError(err.message));
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setMessage('');
    try {
      const [profile, preferences] = await Promise.all([
        api<Profile>('/profile', { method: 'PUT', body: JSON.stringify({ name: form.name, phone: form.phone, address: form.address }) }),
        api<Preferences>('/preferences', { method: 'PUT', body: JSON.stringify(prefs) }),
      ]);
      setForm(profile);
      setPrefs({ occasion: preferences.occasion ?? prefs.occasion, flavor: preferences.flavor ?? prefs.flavor, dietaryNeeds: preferences.dietaryNeeds ?? prefs.dietaryNeeds });
      setMessage('Your profile and recommendation preferences were saved.');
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
    if (!confirm('Delete your Cakelytix account and anonymize your personal data?')) return;
    try {
      await api('/profile', { method: 'DELETE' });
      clearSession();
      navigate('/', { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Deletion failed'); }
  };

  return (
    <AppShell title="Profile & privacy" subtitle="Manage contact information, preferences, and personal data rights.">
      {error && <ErrorBanner message={error} />}
      {!form && !error ? <LoadingState /> : (
        <div className="system-grid profile-layout">
          <div>
            <Panel title="Personal information" description="Used for order communication, recommendations, and delivery">
              <form className="auth-form" onSubmit={save}>
                <div className="system-form-grid">
                  <div className="system-field"><label>Full name</label><input className="system-input" value={form?.name || ''} onChange={(event) => setForm((value) => value && ({ ...value, name: event.target.value }))} required /></div>
                  <div className="system-field"><label>Email address</label><input className="system-input" value={form?.email || ''} disabled /></div>
                  <div className="system-field"><label>Phone number</label><input className="system-input" value={form?.phone || ''} onChange={(event) => setForm((value) => value && ({ ...value, phone: event.target.value }))} /></div>
                  <div className="system-field system-field-wide"><label>Delivery address</label><textarea className="system-textarea" value={form?.address || ''} onChange={(event) => setForm((value) => value && ({ ...value, address: event.target.value }))} /></div>
                  <div className="system-field"><label>Preferred occasion</label><input className="system-input" value={prefs.occasion} onChange={(event) => setPrefs({ ...prefs, occasion: event.target.value })} placeholder="Birthday, wedding…" /></div>
                  <div className="system-field"><label>Preferred flavor</label><input className="system-input" value={prefs.flavor} onChange={(event) => setPrefs({ ...prefs, flavor: event.target.value })} placeholder="Chocolate, vanilla…" /></div>
                  <div className="system-field system-field-wide"><label>Dietary needs</label><input className="system-input" value={prefs.dietaryNeeds} onChange={(event) => setPrefs({ ...prefs, dietaryNeeds: event.target.value })} placeholder="Eggless, nut-free, gluten-free…" /></div>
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
