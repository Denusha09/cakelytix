import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Printer, X } from 'lucide-react';
import Cake3D from '../Cake3D';
import ProductionBrief from '../studio/ProductionBrief';
import { formatCurrency } from '../../config/business';
import { getSizeScale } from '../../lib/cakePricing';
import { cakeDesignV2ToLegacy, migrateLegacyDesignToV2, type CakeDesignVersion } from '../../types/cakeDesign';

export type StaffSavedDesign = {
  id: number;
  name: string;
  specification: Partial<CakeDesignVersion>;
  estimated_price: number;
  price_breakdown?: { items?: { code: string; label: string; quantity: number; total: number }[]; total?: number } | null;
  created_at: string;
  customer_name: string;
  customer_email: string;
  is_ordered: boolean;
  order_id: number | null;
  order_status: string | null;
  payment_status: string | null;
};

export default function SavedDesignViewer({ item, onClose }: { item: StaffSavedDesign; onClose: () => void }) {
  const design = migrateLegacyDesignToV2(item.specification, item.name);
  const legacyPreview = cakeDesignV2ToLegacy(design);
  const sizeScale = getSizeScale(legacyPreview.size);
  return (
    <div className="order-design-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="order-design-modal" role="dialog" aria-modal="true" aria-labelledby="saved-design-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="order-design-head">
          <div><span>{item.is_ordered ? 'Ordered production design' : 'Customer saved draft — not for production'}</span><h2 id="saved-design-title">{item.name}</h2><p>Saved by {item.customer_name || 'Valued Customer'} ({item.customer_email || 'Direct customer'}) on {new Date(item.created_at).toLocaleDateString()}</p></div>
          <div className="order-design-actions"><button type="button" className="system-button secondary" onClick={() => window.print()}><Printer size={15} /> Print brief</button><button type="button" className="order-design-close" onClick={onClose} aria-label="Close design"><X size={20} /></button></div>
        </header>
        {!item.is_ordered && <div className="draft-warning"><strong>Saved draft only</strong><span>This design is visible for review, but production should begin only after the customer places an order and payment is confirmed.</span></div>}
        <div className="order-design-content">
          <div className="order-design-preview">
            <Canvas shadows camera={{ position: [0, 0.5, 3.4 * sizeScale], fov: 45 }}>
              <ambientLight intensity={0.75} /><pointLight position={[5, 5, 5]} intensity={1.5} castShadow /><pointLight position={[-5, 5, -5]} intensity={0.5} /><directionalLight position={[0, 5, 0]} intensity={0.8} />
              <Cake3D designV2={design} color={legacyPreview.frostingColor} tiers={legacyPreview.tiers} shape={legacyPreview.shape} sizeScale={sizeScale} frostingStyle={legacyPreview.frostingStyle} frostingTexture={legacyPreview.frostingTexture} ombreColor={legacyPreview.ombreColor} filling={legacyPreview.filling} borderStyle={legacyPreview.borderStyle} accentColor={legacyPreview.accentColor} decoration={legacyPreview.decoration} decorationColor={legacyPreview.decorationColor} topper={legacyPreview.topper} topperNumber={legacyPreview.topperNumber} message={legacyPreview.message.slice(0, 24)} messageFont={legacyPreview.messageFont} messageColor={legacyPreview.messageColor} cakeStand={legacyPreview.cakeStand} />
              <ContactShadows position={[0, -1.2, 0]} opacity={0.4} scale={5.5} blur={2.4} far={2} /><OrbitControls enableZoom={false} minPolarAngle={Math.PI / 3} maxPolarAngle={Math.PI / 1.8} />
            </Canvas>
            <small>Drag the cake to inspect every side.</small>
          </div>
          <ProductionBrief design={design} />
        </div>
        {item.price_breakdown?.items?.length ? (
          <div className="studio-price-breakdown order-price-breakdown">
            {item.price_breakdown.items.map((line) => <div key={line.code}><span>{line.label} <small>x{line.quantity}</small></span><strong>{formatCurrency(Number(line.total))}</strong></div>)}
          </div>
        ) : null}
        <div className="order-design-summary">
          <div><span>Estimated price</span><strong>{formatCurrency(Number(item.estimated_price))}</strong></div>
          <div><span>Design state</span><strong>{item.is_ordered ? 'Ordered' : 'Saved draft'}</strong></div>
          <div><span>Order</span><strong>{item.order_id ? `#${item.order_id}` : 'Not ordered'}</strong></div>
          <div><span>Payment</span><strong>{item.payment_status || 'Not started'}</strong></div>
        </div>
      </section>
    </div>
  );
}
