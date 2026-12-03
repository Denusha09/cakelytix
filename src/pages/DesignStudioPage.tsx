import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Toast from '../components/layout/Toast';
import StudioShell from '../components/studio/StudioShell';
import {
  applyCakeTemplateToDesign,
  cakeDesignV2ToLegacy,
  CAKE_TEMPLATES,
  createEmptyCakeWorkspace,
  migrateLegacyDesignToV2,
  type CakeDesignV2,
  type CakeDesignVersion,
} from '../types/cakeDesign';
import { calculatePriceBreakdown, type PriceBreakdown } from '../lib/cakePricing';
import { estimateCakeNutrition } from '../lib/cakeNutrition';
import { canAddToCart, validateDesign } from '../lib/cakeValidation';
import { api, getSession } from '../lib/api';

export default function DesignStudioPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const initialSuggestion = (location.state as { design?: Partial<CakeDesignVersion> } | null)?.design;

  const [design, setDesign] = useState<CakeDesignV2>(() => {
    if (initialSuggestion) {
      return migrateLegacyDesignToV2(initialSuggestion);
    }
    const designIdParam = searchParams.get('design');
    const templateParam = searchParams.get('template');
    if (!designIdParam && templateParam) {
      const normalizedParam = templateParam.trim().toLowerCase();
      const matchedTemplate = CAKE_TEMPLATES.find(
        (t) =>
          t.id.toLowerCase() === normalizedParam ||
          t.id.toLowerCase() === normalizedParam.replace(/^cake-/, '') ||
          `cake-${t.id.toLowerCase()}` === normalizedParam
      );
      if (matchedTemplate) {
        return applyCakeTemplateToDesign(createEmptyCakeWorkspace(), matchedTemplate.id, matchedTemplate.label);
      }
    }
    return createEmptyCakeWorkspace();
  });
  const [historyPast, setHistoryPast] = useState<CakeDesignV2[]>([]);
  const [historyFuture, setHistoryFuture] = useState<CakeDesignV2[]>([]);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved' | 'failed'>('saved');

  const [toast, setToast] = useState<string | null>(
    initialSuggestion ? "Loaded the assistant's cake idea — feel free to keep customizing." : null
  );
  const [addingToCart, setAddingToCart] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [savedDesignId, setSavedDesignId] = useState<number | null>(null);
  const [savedDesignOrdered, setSavedDesignOrdered] = useState(false);
  const [cartReady, setCartReady] = useState(false);
  const [hasDesignChangedSinceCart, setHasDesignChangedSinceCart] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [serverPriceBreakdown, setServerPriceBreakdown] = useState<PriceBreakdown | null>(null);
  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [stageMode, setStageMode] = useState<'3d' | '2d' | 'side-by-side'>('3d');
  const session = getSession();
  const isCustomer = session?.user.role === 'customer';

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3500);
  };

  // History & Undo / Redo
  const handleDesignChange = (nextDesign: CakeDesignV2) => {
    setHistoryPast((prev) => [...prev.slice(-24), design]);
    setHistoryFuture([]);
    setSaveStatus('unsaved');
    if (cartReady) {
      setCartReady(false);
      setHasDesignChangedSinceCart(true);
    }
    setCartError(null);
    const updated = { ...nextDesign };
    if (design.preview_image_url && design.preview_status === 'ready') {
      updated.preview_status = 'outdated';
    }
    setDesign(updated);
  };

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [design, ...prev.slice(0, 24)]);
    setDesign(previous);
    setSaveStatus('unsaved');
    if (cartReady) {
      setCartReady(false);
      setHasDesignChangedSinceCart(true);
    }
    setCartError(null);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-24), design]);
    setDesign(next);
    setSaveStatus('unsaved');
    if (cartReady) {
      setCartReady(false);
      setHasDesignChangedSinceCart(true);
    }
    setCartError(null);
  };

  // Warn on beforeunload when unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveStatus === 'unsaved') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveStatus]);

  useEffect(() => {
    if (!initialSuggestion) return;
    navigate(location.pathname, { replace: true, state: null });
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleCopilotDesign = (event: Event) => {
      const customEvent = event as CustomEvent<CakeDesignV2>;
      if (customEvent.detail) {
        setDesign(migrateLegacyDesignToV2(customEvent.detail));
        setSavedDesignId(null);
        setSavedDesignOrdered(false);
        setCartReady(false);
        setHasDesignChangedSinceCart(false);
        setCartError(null);
        setToast(`Applied "${customEvent.detail.name || 'Artisan Cake'}" to 3D Canvas!`);
        setTimeout(() => setToast(null), 4000);
      }
    };
    window.addEventListener('apply-cake-design', handleCopilotDesign);
    return () => window.removeEventListener('apply-cake-design', handleCopilotDesign);
  }, []);

  useEffect(() => {
    const designId = Number(searchParams.get('design'));
    if (Number.isInteger(designId) && designId >= 1) {
      api<{
        id: number;
        name: string;
        specification: CakeDesignVersion;
        is_ordered: boolean;
        design_hash?: string;
        preview_image_url?: string;
        preview_thumbnail_url?: string;
        preview_prompt?: string;
        preview_status?: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed';
      }>(`/designs/${designId}`)
        .then((saved) => {
          const loaded = migrateLegacyDesignToV2(saved.specification, saved.name);
          if (saved.preview_image_url) loaded.preview_image_url = saved.preview_image_url;
          if (saved.preview_thumbnail_url) loaded.preview_thumbnail_url = saved.preview_thumbnail_url;
          if (saved.preview_status) loaded.preview_status = saved.preview_status;
          if (saved.preview_prompt) loaded.preview_prompt = saved.preview_prompt;
          if (saved.design_hash) loaded.design_hash = saved.design_hash;
          setDesign(loaded);
          setSavedDesignId(saved.id);
          setSavedDesignOrdered(saved.is_ordered);
          setSaveStatus('saved');
        })
        .catch((error) => {
          setToast(error instanceof Error ? error.message : 'Could not load saved design.');
          setTimeout(() => setToast(null), 3500);
        });
      return;
    }

    const templateParam = searchParams.get('template');
    if (templateParam && !initialSuggestion && savedDesignId === null) {
      const normalizedParam = templateParam.trim().toLowerCase();
      const matchedTemplate = CAKE_TEMPLATES.find(
        (t) =>
          t.id.toLowerCase() === normalizedParam ||
          t.id.toLowerCase() === normalizedParam.replace(/^cake-/, '') ||
          `cake-${t.id.toLowerCase()}` === normalizedParam
      );

      if (matchedTemplate) {
        queueMicrotask(() => {
          setDesign((current) => {
            if (current.template?.id === matchedTemplate.id) return current;
            return applyCakeTemplateToDesign(createEmptyCakeWorkspace(), matchedTemplate.id, matchedTemplate.label);
          });
        });
      }
    }
  }, [searchParams, initialSuggestion, savedDesignId]);

  const issues = useMemo(() => validateDesign(design), [design]);
  const localPriceBreakdown = useMemo(() => calculatePriceBreakdown(design), [design]);
  const priceBreakdown = serverPriceBreakdown || localPriceBreakdown;
  const price = priceBreakdown.total;
  const legacyPreviewDesign = useMemo(() => cakeDesignV2ToLegacy(design), [design]);
  const nutrition = useMemo(() => estimateCakeNutrition(legacyPreviewDesign), [legacyPreviewDesign]);
  const hasStartedDesign = savedDesignId !== null || Boolean(design.template) || design.tiers.length > 0;
  const addAllowed = canAddToCart(issues);
  const purchaseAllowed = hasStartedDesign && addAllowed;

  // Server quote synchronization
  useEffect(() => {
    // Guard against incomplete/empty tiers before requesting quote
    const hasValidTiers = Boolean(design.tiers && design.tiers.length >= 1);
    const hasValidWeight = (design.weightKg || 0) >= 0.5;
    if (!hasValidTiers || !hasValidWeight || !getSession()) {
      return;
    }

    const abortController = new AbortController();

    const timer = window.setTimeout(() => {
      setIsQuoteLoading(true);
      api<{ estimatedPrice: number; priceBreakdown: PriceBreakdown }>('/designs/quote', {
        method: 'POST',
        body: JSON.stringify({ specification: design }),
        signal: abortController.signal,
      })
        .then((quote) => {
          if (abortController.signal.aborted) return;
          setServerPriceBreakdown(quote.priceBreakdown);
          setIsQuoteLoading(false);
        })
        .catch((err) => {
          if (abortController.signal.aborted) return;
          // Preserve existing valid priceBreakdown on transient failure to avoid UI flashing
          console.warn('[Quote Synchronization] Transient quote fetch warning:', err instanceof Error ? err.message : err);
          setIsQuoteLoading(false);
        });
    }, 450);

    return () => {
      abortController.abort();
      window.clearTimeout(timer);
    };
  }, [design]);

  const exportPreviewPng = async () => {
    const previewReady = design.preview_status === 'ready' && Boolean(design.preview_image_url);
    if (!previewReady || !design.preview_image_url) {
      notify('Generate a preview before downloading.');
      return;
    }
    try {
      const token = getSession()?.token;
      const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const targetId = savedDesignId || design.id;
      const downloadUrl = targetId
        ? `${apiBase}/designs/${targetId}/preview-image`
        : (design.preview_image_url.startsWith('http')
            ? design.preview_image_url
            : `${apiBase.replace(/\/api$/, '')}${design.preview_image_url.startsWith('/') ? '' : '/'}${design.preview_image_url}`);

      const res = await fetch(downloadUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      let ext = 'jpg';
      if (contentType.includes('image/png')) ext = 'png';
      else if (contentType.includes('image/webp')) ext = 'webp';
      else if (contentType.includes('image/jpeg')) ext = 'jpg';

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      const baseName = (design.name || 'cake-preview').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'cake-preview';
      link.download = `${baseName}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      notify('Downloaded cake preview.');
    } catch {
      notify('Could not download preview image.');
    }
  };

  const handleGeneratePreview = async (additionalInstructions?: string) => {
    if (isGeneratingPreview) return;

    if (design.tiers.length === 0 && !design.template) {
      notify('Please choose a cake shape to start your design before generating a preview.');
      return;
    }
    if (!getSession()) {
      notify('Please sign in to generate an AI preview.');
      navigate('/login');
      return;
    }

    // Immediately clear stale error state
    setDesign((prev) => ({
      ...prev,
      preview_status: 'generating',
      preview_error_category: null,
    }));
    setIsGeneratingPreview(true);

    try {
      let currentDesignId = savedDesignId;
      const updateExisting = Boolean(currentDesignId && !savedDesignOrdered);
      const designToSave = {
        ...design,
        ...(additionalInstructions ? { additionalInstructions: additionalInstructions.trim() } : {}),
      };
      const saved = await api<{ id: number; preview_status?: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed'; design_hash?: string }>(
        updateExisting ? `/designs/${currentDesignId}` : '/designs',
        {
          method: updateExisting ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: design.name || `${design.occasion || 'custom'} cake`,
            specification: designToSave,
            estimatedPrice: price,
          }),
        },
      );
      currentDesignId = saved.id;
      setSavedDesignId(saved.id);
      setSavedDesignOrdered(false);
      setSaveStatus('saved');

      const res = await api<{
        success: boolean;
        previewImageUrl?: string;
        preview_image_url?: string;
        previewThumbnailUrl?: string;
        preview_thumbnail_url?: string;
        previewPrompt?: string;
        preview_prompt?: string;
        previewStatus?: 'ready' | 'outdated' | 'failed';
        preview_status?: 'ready' | 'outdated' | 'failed';
        designHash?: string;
        design_hash?: string;
        previewGeneratedAt?: string;
        preview_generated_at?: string;
        previewMetadata?: CakeDesignV2['preview_metadata'];
        preview_metadata?: CakeDesignV2['preview_metadata'];
        provider?: string;
        model?: string;
        isFallback?: boolean;
        message?: string;
        errorCategory?: string;
        error_category?: string;
      }>(`/designs/${currentDesignId}/generate-preview`, {
        method: 'POST',
        body: JSON.stringify({ additionalInstructions: additionalInstructions?.trim() || '' }),
      });

      if (res.success) {
        const imageUrl = res.previewImageUrl || res.preview_image_url || '';
        const thumbUrl = res.previewThumbnailUrl || res.preview_thumbnail_url || imageUrl;
        const prompt = res.previewPrompt || res.preview_prompt || '';
        const status = res.previewStatus || res.preview_status || 'ready';
        const hash = res.designHash || res.design_hash || '';
        const genAt = res.previewGeneratedAt || res.preview_generated_at || new Date().toISOString();
        const metadata = res.previewMetadata || res.preview_metadata || (res.provider ? { provider: res.provider, model: res.model } : null);

        setDesign((prev) => ({
          ...prev,
          preview_image_url: imageUrl || prev.preview_image_url,
          preview_thumbnail_url: thumbUrl || prev.preview_thumbnail_url,
          preview_prompt: prompt || prev.preview_prompt,
          preview_status: status,
          design_hash: hash || prev.design_hash,
          preview_generated_at: genAt,
          preview_metadata: metadata || prev.preview_metadata,
          preview_error_category: null,
        }));

        // Seamlessly switch canvas to 2D view upon generation completion
        setStageMode('2d');

        const providerLabel = (res.provider === 'cloudflare' || metadata?.provider === 'cloudflare')
          ? 'Cloudflare Workers AI'
          : res.provider === 'gemini'
          ? 'Gemini'
          : 'AI Provider';
        notify(`Realistic 2D AI preview generated with ${providerLabel}!`);
      } else {
        const errCat = res.errorCategory || res.error_category || 'provider_unavailable';
        setDesign((prev) => ({
          ...prev,
          preview_status: 'failed',
          preview_error_category: errCat,
        }));
        let failureNotice = res.message || 'AI preview generation is temporarily unavailable.';
        if (errCat === 'rate_limited') {
          failureNotice = 'AI preview is temporarily busy. Please try again shortly.';
        } else if (errCat === 'quota_exhausted') {
          failureNotice = 'AI preview quota has been reached. Please try again later.';
        } else if (errCat === 'configuration_error') {
          failureNotice = 'AI preview configuration error. Please contact support.';
        }
        notify(failureNotice);
      }
    } catch (err) {
      setDesign((prev) => ({
        ...prev,
        preview_status: 'failed',
        preview_error_category: 'provider_unavailable',
      }));
      notify(err instanceof Error ? err.message : 'Could not generate 2D cake preview.');
    } finally {
      setIsGeneratingPreview(false);
    }
  };

  const handleAddToCart = async () => {
    if (addingToCart) return;

    if (!hasStartedDesign) {
      const msg = 'Please customize at least one cake option before adding it to cart.';
      setCartError(msg);
      notify(msg);
      return;
    }
    if (priceBreakdown.hasPendingPricing) {
      const msg = 'Contains items awaiting bakery price review before ordering.';
      setCartError(msg);
      notify('This design contains custom items awaiting bakery price review. You can save the design, but checkout opens once approved.');
      return;
    }
    if (!addAllowed) {
      const msg = 'Please fix design issues before adding to cart.';
      setCartError(msg);
      notify(msg);
      return;
    }
    if (!getSession()) {
      setCartError('Please sign in to add your cake design to the cart.');
      notify('Please sign in to add your design to the cart.');
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      const msg = 'Only customer accounts can add cake designs to cart.';
      setCartError(msg);
      notify('Only customer accounts can add cake designs to cart. Admins can save and review designs.');
      return;
    }

    setAddingToCart(true);
    setCartError(null);
    try {
      const updateExisting = savedDesignId && !savedDesignOrdered;
      const saved = await api<{ id: number }>(updateExisting ? `/designs/${savedDesignId}` : '/designs', {
        method: updateExisting ? 'PUT' : 'POST',
        body: JSON.stringify({ name: design.name || `${design.occasion || 'custom'} cake`, specification: design, estimatedPrice: price }),
      });
      try {
        await api('/cart', { method: 'POST', body: JSON.stringify({ designId: saved.id }) });
      } catch (cartApiErr) {
        const errMsg = cartApiErr instanceof Error ? cartApiErr.message : String(cartApiErr);
        // If backend responds that the design is already in the cart, treat this as success
        if (!errMsg.toLowerCase().includes('already in') && !errMsg.toLowerCase().includes('already exists')) {
          throw cartApiErr;
        }
      }
      setSavedDesignId(saved.id);
      setSavedDesignOrdered(false);
      setCartReady(true);
      setHasDesignChangedSinceCart(false);
      setCartError(null);
      setSaveStatus('saved');
      notify('Design added to cart. You can now proceed to checkout.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not add this design to your cart.';
      setCartError(msg);
      notify(msg);
    } finally {
      setAddingToCart(false);
    }
  };

  const saveDesign = async () => {
    if (!hasStartedDesign) {
      notify('Please customize at least one cake option before saving.');
      return;
    }
    if (!addAllowed) {
      notify('Please fix the design issues before saving.');
      return;
    }
    if (!getSession()) {
      navigate('/login');
      return;
    }
    setSaving(true);
    setSaveStatus('saving');
    try {
      const updateExisting = savedDesignId && !savedDesignOrdered;
      const saved = await api<{ id: number; preview_status?: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed'; design_hash?: string }>(
        updateExisting ? `/designs/${savedDesignId}` : '/designs',
        {
          method: updateExisting ? 'PUT' : 'POST',
          body: JSON.stringify({
            name: design.name || `${design.occasion || 'custom'} cake`,
            specification: design,
            estimatedPrice: price,
          }),
        },
      );
      setSavedDesignId(saved.id);
      setSavedDesignOrdered(false);
      setSaveStatus('saved');
      if (saved.preview_status) {
        setDesign((prev) => ({ ...prev, preview_status: saved.preview_status, design_hash: saved.design_hash || prev.design_hash }));
      }
      notify(updateExisting ? 'Saved design updated. Bakery staff can review the latest version.' : 'Design saved. It is now available in your library and visible to bakery staff.');
    } catch (error) {
      setSaveStatus('failed');
      notify(error instanceof Error ? error.message : 'Could not save design.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="studio-root-container">
      {toast && <Toast message={toast} />}

      <StudioShell
        design={design}
        onChange={handleDesignChange}
        servings={nutrition.servings || 24}
        priceBreakdown={priceBreakdown}
        isLoadingQuote={isQuoteLoading}
        saveStatus={saveStatus}
        isSaving={saving}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSaveDraft={saveDesign}
        onSaveDesign={saveDesign}
        onAddToCart={handleAddToCart}
        onCheckout={() => navigate('/customer/cart')}
        isAddingToCart={addingToCart}
        canAddToCart={purchaseAllowed}
        canProceedToCheckout={purchaseAllowed && cartReady && !hasDesignChangedSinceCart && !priceBreakdown.hasPendingPricing}
        isAddedToCart={cartReady}
        hasDesignChangedSinceCart={hasDesignChangedSinceCart}
        cartError={cartError}
        stageMode={stageMode}
        onStageModeChange={setStageMode}
        onGeneratePreview={handleGeneratePreview}
        isGeneratingPreview={isGeneratingPreview}
        onExportPng={exportPreviewPng}
      />

    </div>
  );
}
