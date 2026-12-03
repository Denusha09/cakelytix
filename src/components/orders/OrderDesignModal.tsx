import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { MapPin, Printer, X } from 'lucide-react';
import Cake3D from '../Cake3D';
import ProductionBrief from '../studio/ProductionBrief';
import { formatCurrency } from '../../config/business';
import { getSizeScale } from '../../lib/cakePricing';
import { cakeDesignV2ToLegacy, migrateLegacyDesignToV2, type CakeDesignVersion } from '../../types/cakeDesign';

export type StaffOrderDesign = {
  id: number;
  customer_name: string;
  cake_name: string;
  amount: number;
  status: string;
  payment_status: string;
  delivery_status: string;
  delivery_address: string;
  created_at: string;
  design_specification: Partial<CakeDesignVersion> | null;
  price_breakdown?: { items?: { code: string; label: string; quantity: number; total: number }[]; total?: number } | null;
};

export default function OrderDesignModal({ order, onClose }: { order: StaffOrderDesign; onClose: () => void }) {
  const design = migrateLegacyDesignToV2(order.design_specification, order.cake_name);
  const legacyPreview = cakeDesignV2ToLegacy(design);
  const sizeScale = getSizeScale(legacyPreview.size);

  return (
    <div className="order-design-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="order-design-modal" role="dialog" aria-modal="true" aria-labelledby="order-design-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="order-design-head">
          <div><span>Kitchen design specification</span><h2 id="order-design-title">Order #{order.id} · {order.cake_name}</h2><p>Placed by {order.customer_name || 'Valued Customer'} on {new Date(order.created_at).toLocaleDateString()}</p></div>
          <div className="order-design-actions"><button type="button" className="system-button secondary" onClick={() => window.print()}><Printer size={15} /> Print brief</button><button type="button" className="order-design-close" onClick={onClose} aria-label="Close design"><X size={20} /></button></div>
        </header>

        <div className="order-design-content">
          <div className="order-design-preview">
            <Canvas shadows camera={{ position: [0, 0.5, 3.4 * sizeScale], fov: 45 }}>
              <ambientLight intensity={0.75} />
              <pointLight position={[5, 5, 5]} intensity={1.5} castShadow />
              <pointLight position={[-5, 5, -5]} intensity={0.5} />
              <directionalLight position={[0, 5, 0]} intensity={0.8} />
              <Cake3D designV2={design} color={legacyPreview.frostingColor} tiers={legacyPreview.tiers} shape={legacyPreview.shape} sizeScale={sizeScale} frostingStyle={legacyPreview.frostingStyle} frostingTexture={legacyPreview.frostingTexture} ombreColor={legacyPreview.ombreColor} filling={legacyPreview.filling} borderStyle={legacyPreview.borderStyle} accentColor={legacyPreview.accentColor} decoration={legacyPreview.decoration} decorationColor={legacyPreview.decorationColor} topper={legacyPreview.topper} topperNumber={legacyPreview.topperNumber} message={legacyPreview.message.slice(0, 24)} messageFont={legacyPreview.messageFont} messageColor={legacyPreview.messageColor} cakeStand={legacyPreview.cakeStand} />
              <ContactShadows position={[0, -1.2, 0]} opacity={0.4} scale={5.5} blur={2.4} far={2} />
              <OrbitControls enableZoom={false} minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 1.8} />
            </Canvas>
            <small>Drag the cake to inspect every side.</small>
          </div>
          <ProductionBrief design={design} />
        </div>

        {order.price_breakdown?.items?.length ? (
          <div className="studio-price-breakdown order-price-breakdown">
            {order.price_breakdown.items.map((item) => <div key={item.code}><span>{item.label} <small>x{item.quantity}</small></span><strong>{formatCurrency(Number(item.total))}</strong></div>)}
          </div>
        ) : null}
        <div className="order-design-summary">
          <div><span>Order total</span><strong>{formatCurrency(Number(order.amount))}</strong></div>
          <div><span>Order status</span><strong>{order.status}</strong></div>
          <div><span>Payment</span><strong>{order.payment_status}</strong></div>
          <div><span>Delivery</span><strong>{order.delivery_status || 'Preparing'}</strong></div>
          <div className="order-design-address"><span><MapPin size={14} /> Delivery address</span><strong>{order.delivery_address || 'Not provided'}</strong></div>
        </div>
      </section>
    </div>
  );
}
