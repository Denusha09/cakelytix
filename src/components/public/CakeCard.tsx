import { Eye, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '../../config/business';
import type { CakeListing } from '../landing/landingData';
import CakeImage from '../common/CakeImage';

interface CakeCardProps {
  cake: CakeListing;
  index: number;
  addingId?: string | number | null;
  onAdd: (cake: CakeListing) => void;
  onSelect?: (cake: CakeListing) => void;
}

export default function CakeCard({
  cake,
  index,
  addingId,
  onAdd,
  onSelect,
}: CakeCardProps) {
  const isAdding = addingId === cake.id;

  return (
    <article className="clx-cake-card" data-reveal>
      <div className="clx-cake-image">
        <CakeImage
          cake={cake}
          src={cake.image_url ?? cake.imageUrl ?? cake.image}
          alt={`${cake.name} celebration cake`}
          loading="lazy"
          updatedAt={cake.updated_at ?? cake.updatedAt}
        />
        {cake.tag && <span>{cake.tag}</span>}
        <small>{String(index + 1).padStart(2, '0')}</small>
      </div>

      <div className="clx-cake-body">
        <div className="clx-cake-top-info">
          <p className="clx-cake-occasion">{cake.occasion.replace('-', ' ')}</p>
          <h3 className="clx-cake-title">{cake.name}</h3>
          <p className="clx-cake-desc">{cake.description}</p>
        </div>

        {cake.colors && cake.colors.length > 0 && (
          <div className="clx-cake-colors" aria-label="Signature palette">
            {cake.colors.map((c) => (
              <i key={c} style={{ backgroundColor: c }} title={c} />
            ))}
          </div>
        )}

        <div className="clx-cake-meta">
          <div>
            <strong>{formatCurrency(cake.price)}</strong>
            <span>Serves {cake.serves}</span>
          </div>
        </div>

        <div className="clx-cake-actions">
          <button
            type="button"
            className="clx-cake-order-btn"
            onClick={() => onAdd(cake)}
            disabled={isAdding}
            aria-label={`Order ${cake.name}`}
          >
            {isAdding ? 'Adding...' : 'Order this cake'} <ShoppingBag size={15} />
          </button>
          {onSelect && (
            <button
              type="button"
              className="clx-cake-detail-btn"
              onClick={() => onSelect(cake)}
              aria-label={`View details for ${cake.name}`}
            >
              <Eye size={15} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
