import { Link } from 'react-router-dom';
import { ShoppingCart, XCircle } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import { Panel } from '../../components/ui/SystemUi';

export default function PaymentCancelPage() {
  return (
    <AppShell title="Payment cancelled" subtitle="Stripe checkout was cancelled before payment completed.">
      <Panel title="Your payment was not completed" description="No payment was confirmed for this checkout session.">
        <div className="payment-result-card payment-result-warning">
          <XCircle size={42} />
          <h3>Checkout cancelled</h3>
          <p>You can return to your orders or create a new cart checkout when you are ready.</p>
          <Link className="system-button" to="/customer/my-orders"><ShoppingCart size={15} /> View my orders</Link>
        </div>
      </Panel>
    </AppShell>
  );
}
