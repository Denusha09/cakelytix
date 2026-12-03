import { useEffect, useState } from 'react';
import { Crown, Gift, Star, Trophy } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { ErrorBanner, LoadingState, Panel, StatCard } from '../../components/ui/SystemUi';
import { api } from '../../lib/api';
import { formatCurrency } from '../../config/business';

type Transaction = { id: number; transaction_type: string; points: number; description: string; created_at: string };
type Rewards = { points: number; qualifying_spend: number; earned_points: number; redeemed_points: number; history: Transaction[] };

export default function RewardsPage() {
  const [data, setData] = useState<Rewards | null>(null);
  const [redeem, setRedeem] = useState(100);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = () => api<Rewards>('/rewards').then(setData).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await api('/rewards/redeem', { method: 'POST', body: JSON.stringify({ points: redeem }) });
      setMessage(`${redeem} points redeemed successfully.`);
      load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Redemption failed'); }
  };

  const tier = (data?.points || 0) >= 10000 ? 'Gold' : (data?.points || 0) >= 5000 ? 'Silver' : 'Member';
  return (
    <AppShell title="Rewards" subtitle="Earn and redeem Star Points from paid, completed orders.">
      {error && <ErrorBanner message={error} />}
      {!data && !error ? <LoadingState /> : data && <>
        <div className="rewards-hero"><div><span>Your balance</span><strong>{data.points.toLocaleString()}</strong><p>Star Points</p></div><Star size={70} /></div>
        <div className="system-grid system-grid-3">
          <StatCard label="Current tier" value={tier} detail="Membership status" icon={<Crown />} />
          <StatCard label="Qualifying spend" value={formatCurrency(data.qualifying_spend)} detail="Paid and completed orders" icon={<Trophy />} />
          <StatCard label="Earning rate" value="1×" detail="Point per LKR 100" icon={<Gift />} />
        </div>
        <Panel title="Redeem points" description="Minimum redemption: 100 points">
          <form className="reward-redeem" onSubmit={submit}><input className="system-input" type="number" min="100" step="100" value={redeem} onChange={(event) => setRedeem(Number(event.target.value))} /><button className="system-button">Redeem points</button>{message && <span className="success-message">{message}</span>}</form>
        </Panel>
        <Panel title="Loyalty history" description={`${data.redeemed_points} points redeemed`}>
          <div className="reward-history">{data.history.length ? data.history.map((item) => {
            const value = item.transaction_type === 'Redeem' ? -item.points : item.points;
            return <div key={item.id}><span><strong>{item.transaction_type}</strong><small>{item.description} · {new Date(item.created_at).toLocaleDateString()}</small></span><b>{value > 0 ? '+' : ''}{value}</b></div>;
          }) : <p>No reward activity yet.</p>}</div>
        </Panel>
      </>}
    </AppShell>
  );
}
