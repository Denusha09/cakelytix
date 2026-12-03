import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardList } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { ErrorBanner, LoadingState, Panel } from '../../components/ui/SystemUi';
import { api } from '../../lib/api';

type PaymentStatusResponse = { status: 'Paid' | 'Pending' | 'Failed'; orderIds: number[] };

export default function PaymentSuccessPage() {
  const [params] = useSearchParams();
  const sessionId = params.get('session_id');
  const [result, setResult] = useState<PaymentStatusResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(sessionId));

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    let attempts = 0;
    const poll = () => {
      api<PaymentStatusResponse>(`/payments/stripe/session/${encodeURIComponent(sessionId)}`)
        .then((next) => {
          if (!active) return;
          setResult(next);
          setLoading(false);
          if (next.status === 'Pending' && attempts < 15) {
            attempts += 1;
            window.setTimeout(poll, 2000);
          }
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Could not read payment status');
          setLoading(false);
        });
    };
    poll();
    return () => { active = false; };
  }, [sessionId]);

  return (
    <AppShell title="Payment status" subtitle="Stripe confirms payment through the server webhook.">
      {loading ? <LoadingState /> : !sessionId ? <ErrorBanner message="Stripe did not return a payment session." /> : error ? <ErrorBanner message={error} /> : (
        <Panel title={result?.status === 'Paid' ? 'Your cake order is paid' : result?.status === 'Failed' ? 'Payment failed or expired' : 'Payment is still processing'} description={result?.status === 'Paid' ? 'The bakery team can now prepare your order when it reaches production.' : 'This page does not mark payments paid. Stripe webhook confirmation is authoritative.'}>
          <div className="payment-result-card">
            <CheckCircle2 size={42} />
            <h3>{result?.status === 'Paid' ? 'Payment confirmed' : result?.status || 'Payment pending'}</h3>
            <p>{result?.orderIds.length ? `Order${result.orderIds.length > 1 ? 's' : ''} ${result.orderIds.map((id) => `#${id}`).join(', ')} currently show ${result.status.toLowerCase()}.` : 'Stripe has not returned an order status yet.'}</p>
            <Link className="system-button" to="/customer/my-orders"><ClipboardList size={15} /> View my orders</Link>
          </div>
        </Panel>
      )}
    </AppShell>
  );
}
