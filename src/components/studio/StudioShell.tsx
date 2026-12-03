import { useState } from 'react';
import './studio-redesign.css';
import StudioHeader from './StudioHeader';
import StudioProgress, { type StudioStage } from './StudioProgress';
import StudioCanvas from './StudioCanvas';
import StudioActionBar from './StudioActionBar';
import BuildCakeStep from './BuildCakeStep';
import FlavoursToppingsStep from './FlavoursToppingsStep';
import DecorateTextStep from './DecorateTextStep';
import ReviewGenerateStep from './ReviewGenerateStep';
import type { CakeDesignV2 } from '../../types/cakeDesign';
import type { PriceBreakdown } from '../../lib/cakePricing';

export interface StudioShellProps {
  design: CakeDesignV2;
  onChange: (next: CakeDesignV2) => void;
  servings: number | string;
  priceBreakdown: PriceBreakdown;
  isLoadingQuote?: boolean;
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'failed';
  isSaving: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveDraft: () => void;
  onSaveDesign: () => void;
  onAddToCart: () => void;
  onCheckout: () => void;
  isAddingToCart: boolean;
  canAddToCart: boolean;
  canProceedToCheckout: boolean;
  isAddedToCart?: boolean;
  hasDesignChangedSinceCart?: boolean;
  cartError?: string | null;
  stageMode?: '3d' | '2d' | 'side-by-side';
  onStageModeChange?: (mode: '3d' | '2d' | 'side-by-side') => void;
  onGeneratePreview: (additionalInstructions?: string) => void;
  isGeneratingPreview: boolean;
  onExportPng: () => void;
}

export default function StudioShell({
  design,
  onChange,
  servings,
  priceBreakdown,
  isLoadingQuote,
  saveStatus,
  isSaving,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSaveDraft,
  onSaveDesign,
  onAddToCart,
  onCheckout,
  isAddingToCart,
  canAddToCart,
  canProceedToCheckout,
  isAddedToCart = false,
  hasDesignChangedSinceCart = false,
  cartError = null,
  stageMode,
  onStageModeChange,
  onGeneratePreview,
  isGeneratingPreview,
  onExportPng,
}: StudioShellProps) {
  const [currentStage, setCurrentStage] = useState<StudioStage>(1);
  const [internalStageMode, setInternalStageMode] = useState<'3d' | '2d' | 'side-by-side'>('3d');
  const activeStageMode = stageMode !== undefined ? stageMode : internalStageMode;
  const handleStageModeChange = onStageModeChange || setInternalStageMode;
  const [selectedDecoId, setSelectedDecoId] = useState<string | null>(null);
  const [hasConfirmedReview, setHasConfirmedReview] = useState(false);
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [decorateTab, setDecorateTab] = useState<'decorations' | 'text' | 'special-designs'>('decorations');

  const hasTiers = design.tiers.length > 0 || Boolean(design.template);
  const hasFlavours = hasTiers && design.tiers.every((t) => Boolean(t.spongeFlavorId && t.fillingId && t.frosting?.typeId));
  const isValidForReview = hasTiers;

  const handleStageDesignChange = (nextDesign: CakeDesignV2) => {
    setHasConfirmedReview(false);
    onChange(nextDesign);
  };

  const openSpecialDesigns = () => {
    setDecorateTab('special-designs');
    setCurrentStage(3);
  };

  return (
    <div className="studio-redesign-shell">
      {/* 1. Header */}
      <StudioHeader
        designName={design.name}
        onDesignNameChange={(name) => handleStageDesignChange({ ...design, name })}
        saveStatus={saveStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
        onSaveDraft={onSaveDraft}
        isSaving={isSaving}
      />

      {/* 2. Four-Stage Progress Stepper */}
      <StudioProgress
        currentStage={currentStage}
        onSelectStage={(stg) => setCurrentStage(stg)}
        hasTiers={hasTiers}
        hasFlavours={hasFlavours}
        isValidForReview={isValidForReview}
      />

      {/* 3. Main Workspace: 70% Canvas, 30% Contextual Controls */}
      <main className="studio-main-workspace">
        {/* Left: Mounted 3D Canvas across all stages */}
        <StudioCanvas
          design={design}
          currentStage={currentStage}
          servings={servings}
          stageMode={activeStageMode}
          onStageModeChange={handleStageModeChange}
        />

        {/* Right: Contextual Controls Panel for current stage */}
        <div className="studio-controls-container">
          {currentStage === 1 && (
            <BuildCakeStep
              design={design}
              onChange={handleStageDesignChange}
              onOpenSpecialDesigns={openSpecialDesigns}
            />
          )}

          {currentStage === 2 && (
            <FlavoursToppingsStep
              design={design}
              onChange={handleStageDesignChange}
            />
          )}

          {currentStage === 3 && (
            <DecorateTextStep
              design={design}
              onChange={handleStageDesignChange}
              selectedDecorationId={selectedDecoId}
              onSelectDecoration={setSelectedDecoId}
              activeTab={decorateTab}
              onActiveTabChange={setDecorateTab}
            />
          )}

          {currentStage === 4 && (
            <ReviewGenerateStep
              design={design}
              servings={servings}
              priceBreakdown={priceBreakdown}
              isLoadingQuote={isLoadingQuote}
              hasConfirmed={hasConfirmedReview}
              onConfirmChange={setHasConfirmedReview}
              onGeneratePreview={() => onGeneratePreview(additionalInstructions)}
              isGeneratingPreview={isGeneratingPreview}
              onExportPng={onExportPng}
              additionalInstructions={additionalInstructions}
              onAdditionalInstructionsChange={setAdditionalInstructions}
              isAddedToCart={isAddedToCart}
              hasDesignChangedSinceCart={hasDesignChangedSinceCart}
            />
          )}
        </div>
      </main>

      {/* 4. Bottom Sticky Action Bar */}
      <StudioActionBar
        currentStage={currentStage}
        onSelectStage={(stg) => setCurrentStage(stg)}
        weightKg={design.weightKg}
        servings={servings}
        tierCount={design.tiers.length}
        price={priceBreakdown.total}
        hasPendingPricing={Boolean(priceBreakdown.hasPendingPricing)}
        decorationCount={design.decorations.length}
        textCount={design.texts.length}
        onOpenSpecialDesigns={openSpecialDesigns}
        onSaveDesign={onSaveDesign}
        onAddToCart={onAddToCart}
        onCheckout={onCheckout}
        isSaving={isSaving}
        isAddingToCart={isAddingToCart}
        canAddToCart={canAddToCart && !isGeneratingPreview && !isAddingToCart && (currentStage === 4 ? hasConfirmedReview : true)}
        canProceedToCheckout={canProceedToCheckout && !isGeneratingPreview && !isAddingToCart && hasConfirmedReview && Boolean(isAddedToCart) && !hasDesignChangedSinceCart}
        isAddedToCart={isAddedToCart}
        hasDesignChangedSinceCart={hasDesignChangedSinceCart}
        cartError={cartError}
        hasConfirmedReview={hasConfirmedReview}
      />
    </div>
  );
}
