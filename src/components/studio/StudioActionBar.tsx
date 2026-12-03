import { ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, Scale, Users, ShoppingCart, Save, Search, RefreshCw } from 'lucide-react';
import type { StudioStage } from './StudioProgress';
import { formatCurrency } from '../../config/business';

export interface StudioActionBarProps {
  currentStage: StudioStage;
  onSelectStage: (stage: StudioStage) => void;
  weightKg: number;
  servings: number | string;
  tierCount: number;
  price: number;
  hasPendingPricing: boolean;
  decorationCount: number;
  textCount: number;
  onOpenSpecialDesigns?: () => void;
  onSaveDesign: () => void;
  onAddToCart: () => void;
  onCheckout: () => void;
  isSaving: boolean;
  isAddingToCart: boolean;
  canAddToCart: boolean;
  canProceedToCheckout: boolean;
  isAddedToCart?: boolean;
  hasDesignChangedSinceCart?: boolean;
  cartError?: string | null;
  hasConfirmedReview?: boolean;
}

export default function StudioActionBar({
  currentStage,
  onSelectStage,
  weightKg,
  servings,
  tierCount,
  price,
  hasPendingPricing,
  decorationCount,
  textCount,
  onOpenSpecialDesigns,
  onSaveDesign,
  onAddToCart,
  onCheckout,
  isSaving,
  isAddingToCart,
  canAddToCart,
  canProceedToCheckout,
  isAddedToCart = false,
  hasDesignChangedSinceCart = false,
  cartError = null,
  hasConfirmedReview = false,
}: StudioActionBarProps) {
  const canContinueFromStage1 = tierCount > 0;

  return (
    <footer className="studio-bottom-action-bar">
      {/* Left Area: Metrics / Back Action */}
      <div className="studio-action-bar-metrics">
        {currentStage === 1 && (
          <>
            <div className="studio-metric-pill">
              <Scale size={16} className="text-stone-500" />
              <span>Estimated weight</span>
              <span className="studio-metric-value">{weightKg.toFixed(1)} kg</span>
            </div>
            <div style={{ width: 1, height: 16, background: '#e5e0d8' }} />
            <div className="studio-metric-pill">
              <Users size={16} className="text-stone-500" />
              <span>Serves approximately</span>
              <span className="studio-metric-value">{servings}</span>
            </div>
          </>
        )}

        {currentStage === 2 && (
          <>
            <div className="studio-metric-pill">
              <Scale size={16} className="text-stone-500" />
              <span>Estimated weight</span>
              <span className="studio-metric-value">{weightKg.toFixed(1)} kg</span>
            </div>
            <div style={{ width: 1, height: 16, background: '#e5e0d8' }} />
            <div className="studio-metric-pill">
              <Users size={16} className="text-stone-500" />
              <span>Serves approximately</span>
              <span className="studio-metric-value">{servings}</span>
            </div>
            <div style={{ width: 1, height: 16, background: '#e5e0d8' }} />
            <div className="studio-metric-pill" style={{ color: '#166534' }}>
              <CheckCircle2 size={15} />
              <span style={{ fontWeight: 600 }}>{tierCount} {tierCount === 1 ? 'tier' : 'tiers'} configured</span>
            </div>
          </>
        )}

        {currentStage === 3 && (
          <>
            <div className="studio-metric-pill">
              <span>Current total</span>
              <span className="studio-metric-value">{formatCurrency(price)}</span>
            </div>
            <div style={{ width: 1, height: 16, background: '#e5e0d8' }} />
            <div className="studio-metric-pill" style={{ color: hasPendingPricing ? '#b45309' : '#166534' }}>
              {hasPendingPricing ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
              <span style={{ fontWeight: 600 }}>
                {hasPendingPricing ? 'Price pending bakery review' : 'All items priced'}
              </span>
            </div>
            <div style={{ width: 1, height: 16, background: '#e5e0d8' }} />
            <div className="studio-metric-pill">
              <Users size={16} className="text-stone-500" />
              <span>
                {decorationCount} {decorationCount === 1 ? 'decoration' : 'decorations'}
                {textCount > 0 ? ` • ${textCount} inscription` : ''}
              </span>
            </div>
          </>
        )}

        {currentStage === 4 && (
          <button
            type="button"
            className="studio-btn-outline"
            onClick={() => onSelectStage(3)}
          >
            <ArrowLeft size={15} />
            <span>Back to Decorate</span>
          </button>
        )}
      </div>

      {/* Right Area: Stage Navigation & Primary Actions */}
      <div className="studio-action-bar-btns">
        {currentStage === 1 && (
          <>
            {onOpenSpecialDesigns && (
              <button
                type="button"
                className="studio-btn-outline"
                onClick={onOpenSpecialDesigns}
              >
                <Search size={15} />
                <span>Search special 3D designs</span>
              </button>
            )}
            <button
              type="button"
              className="studio-btn-primary"
              onClick={() => onSelectStage(2)}
              disabled={!canContinueFromStage1}
              title={canContinueFromStage1 ? 'Proceed to flavours' : 'Choose a shape to begin'}
            >
              <span>Continue to Flavours</span>
              <ArrowRight size={15} />
            </button>
          </>
        )}

        {currentStage === 2 && (
          <>
            <button
              type="button"
              className="studio-btn-outline"
              onClick={() => onSelectStage(1)}
            >
              <ArrowLeft size={15} />
              <span>Back to Build Cake</span>
            </button>
            <button
              type="button"
              className="studio-btn-primary"
              onClick={() => onSelectStage(3)}
            >
              <span>Continue to Decorate</span>
              <ArrowRight size={15} />
            </button>
          </>
        )}

        {currentStage === 3 && (
          <>
            <button
              type="button"
              className="studio-btn-outline"
              onClick={() => onSelectStage(2)}
            >
              <ArrowLeft size={15} />
              <span>Back to Flavours</span>
            </button>
            <button
              type="button"
              className="studio-btn-primary"
              onClick={() => onSelectStage(4)}
            >
              <span>Continue to Review</span>
              <ArrowRight size={15} />
            </button>
          </>
        )}

        {currentStage === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="studio-btn-outline"
                onClick={onSaveDesign}
                disabled={isSaving}
                title="Save current design"
              >
                <Save size={15} />
                <span>{isSaving ? 'Saving…' : 'Save design'}</span>
              </button>

              <button
                type="button"
                className="studio-btn-outline"
                onClick={onAddToCart}
                disabled={!canAddToCart || isAddingToCart}
                style={
                  isAddedToCart && !hasDesignChangedSinceCart
                    ? { borderColor: '#16a34a', color: '#166534', backgroundColor: '#f0fdf4', fontWeight: 600 }
                    : undefined
                }
                title={
                  hasPendingPricing
                    ? 'Awaiting bakery price review before ordering'
                    : isAddedToCart && !hasDesignChangedSinceCart
                    ? 'Design is currently in your cart'
                    : 'Add this design to your cart'
                }
              >
                {isAddingToCart ? (
                  <RefreshCw size={15} className="animate-spin text-amber-700" />
                ) : isAddedToCart && !hasDesignChangedSinceCart ? (
                  <CheckCircle2 size={15} className="text-emerald-600" />
                ) : (
                  <ShoppingCart size={15} />
                )}
                <span>
                  {isAddingToCart
                    ? 'Adding to cart…'
                    : isAddedToCart && !hasDesignChangedSinceCart
                    ? 'Added to cart'
                    : 'Add to cart'}
                </span>
              </button>

              <button
                type="button"
                className="studio-btn-primary"
                onClick={onCheckout}
                disabled={!canProceedToCheckout}
                title={
                  hasPendingPricing
                    ? 'Pending pricing approval'
                    : !isAddedToCart || hasDesignChangedSinceCart
                    ? 'Add this design to your cart first.'
                    : !hasConfirmedReview
                    ? 'Review and confirm your cake details above first.'
                    : 'Proceed to review and delivery checkout'
                }
              >
                <span>Proceed to checkout</span>
                <ArrowRight size={15} />
              </button>
            </div>

            {/* Small helper message near the buttons */}
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 500,
                color: cartError
                  ? '#dc2626'
                  : hasPendingPricing
                  ? '#b45309'
                  : isAddedToCart && !hasDesignChangedSinceCart
                  ? '#166534'
                  : hasDesignChangedSinceCart
                  ? '#b45309'
                  : '#736257',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              {cartError ? (
                <>
                  <AlertCircle size={13} className="text-red-600" />
                  <span>{cartError}</span>
                </>
              ) : hasPendingPricing ? (
                <>
                  <AlertCircle size={13} className="text-amber-600" />
                  <span>Contains items awaiting bakery price review before ordering.</span>
                </>
              ) : isAddedToCart && !hasDesignChangedSinceCart ? (
                <>
                  <CheckCircle2 size={13} className="text-emerald-600" />
                  <span>Your cake design is in the cart. You can now continue to checkout.</span>
                </>
              ) : hasDesignChangedSinceCart ? (
                <>
                  <AlertCircle size={13} className="text-amber-600" />
                  <span>The design changed. Add the updated design to your cart before checkout.</span>
                </>
              ) : (
                <span>Add your confirmed design to the cart to continue to checkout.</span>
              )}
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}
