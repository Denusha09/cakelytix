import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getSession } from '../lib/api';
import Toast from '../components/layout/Toast';
import {
  DEFAULT_DESIGN,
  FILLINGS,
  FROSTING_TYPES,
  SPONGE_FLAVORS,
  V2_FILLINGS,
  migrateLegacyDesignToV2,
  type CakeDesign,
  type CakeDesignVersion,
} from '../types/cakeDesign';
import type { CakeListing } from '../components/landing/landingData';
import CakeInspirationGallery from '../components/landing/CakeInspirationGallery';
import {
  LandingHero,
  EditorialIntro,
  HowItWorksSection,
  StudioShowcase,
  CakeTemplateShowcase,
  CapabilitySection,
  TrustSection,
  CakeCatalogue,
  SavedDesignShowcase,
  BrandStorySection,
  LandingContactCTA,
  LandingFooter,
  type SavedDesign,
  type SavedSummary,
} from '../components/landing/LandingSections';
import LandingHeader from '../components/landing/LandingHeader';
import { CustomCursor, LandingLoadingScreen } from '../components/landing/LandingInteractions';
import { useLandingMotion, useSmoothScroll } from '../components/landing/useLandingMotion';
import '../styles/landing.css';

function buildDesign(listing: CakeListing): CakeDesign {
  return {
    ...DEFAULT_DESIGN,
    ...listing.preset,
    occasion: listing.occasion,
    message: listing.preset.message ?? '',
    isRotating: true,
  };
}

function getSavedDesignSummary(specification: CakeDesignVersion | null | undefined): SavedSummary {
  const fallback: SavedSummary = {
    size: 'Custom',
    tiers: 1,
    shape: 'Round',
    sponge: 'Vanilla',
    filling: 'Buttercream',
    frosting: 'Silk Buttercream',
  };
  if (!specification || typeof specification !== 'object') return fallback;
  try {
    const design = migrateLegacyDesignToV2(specification, 'Custom cake');
    const firstTier = Array.isArray(design.tiers) && design.tiers.length > 0 && design.tiers[0] && typeof design.tiers[0] === 'object'
      ? design.tiers[0]
      : undefined;
    if (!firstTier) return fallback;
    const sponge = SPONGE_FLAVORS.find((item) => item.id === firstTier.spongeFlavorId)?.label || firstTier.spongeFlavorId || fallback.sponge;
    const filling = V2_FILLINGS.find((item) => item.id === firstTier.fillingId)?.label
      || FILLINGS.find((item) => item.id === firstTier.fillingId)?.label
      || firstTier.fillingId
      || fallback.filling;
    const frosting = FROSTING_TYPES.find((item) => item.id === firstTier.frosting?.typeId)?.label
      || firstTier.frosting?.typeId
      || fallback.frosting;
    return {
      size: Number.isFinite(Number(firstTier.diameter)) ? `${firstTier.diameter}"` : fallback.size,
      tiers: Array.isArray(design.tiers) ? design.tiers.length : fallback.tiers,
      shape: typeof firstTier.shape === 'string' ? firstTier.shape.charAt(0).toUpperCase() + firstTier.shape.slice(1) : fallback.shape,
      sponge: String(sponge),
      filling: String(filling),
      frosting: String(frosting),
    };
  } catch {
    return fallback;
  }
}

export default function LandingPage() {
  const navigate = useNavigate();
  const session = useMemo(() => getSession(), []);
  const isCustomer = session?.user.role === 'customer';

  const [toast, setToast] = useState<string | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [loadingDesigns, setLoadingDesigns] = useState(isCustomer);
  const [designError, setDesignError] = useState<string | null>(null);
  const [cakes, setCakes] = useState<CakeListing[]>([]);
  const [loadingCakes, setLoadingCakes] = useState(true);
  const [addingId, setAddingId] = useState<string | number | null>(null);
  const [loaderDone, setLoaderDone] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const studioPath = isCustomer ? '/customer/design-studio' : '/studio';

  useSmoothScroll(true);
  useLandingMotion(rootRef, loaderDone);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let isMounted = true;
    api<CakeListing[]>('/cakes?featured=true')
      .then((items) => {
        if (isMounted && Array.isArray(items)) {
          setCakes(items);
        }
      })
      .catch(() => {
        if (isMounted) setCakes([]);
      })
      .finally(() => {
        if (isMounted) setLoadingCakes(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isCustomer) return;
    let isMounted = true;
    api<SavedDesign[]>('/designs')
      .then((items) => {
        if (isMounted) {
          setSavedDesigns(Array.isArray(items) ? items.slice(0, 6) : []);
          setDesignError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setDesignError(err instanceof Error ? err.message : 'Could not load your saved designs.');
        }
      })
      .finally(() => {
        if (isMounted) setLoadingDesigns(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isCustomer]);


  const addReadyCake = async (listing: CakeListing) => {
    if (!session) {
      notify('Please sign in or register before ordering a cake.');
      navigate('/login');
      return;
    }
    if (!isCustomer) {
      notify('Only customer accounts can order cakes from the storefront.');
      return;
    }
    setAddingId(listing.id);
    try {
      const designSpec = buildDesign(listing);
      const design = await api<{ id: number }>('/designs', {
        method: 'POST',
        body: JSON.stringify({
          name: listing.name,
          specification: migrateLegacyDesignToV2(designSpec, listing.name),
          estimatedPrice: listing.price,
        }),
      });
      await api('/cart', {
        method: 'POST',
        body: JSON.stringify({ designId: design.id }),
      });
      notify(`${listing.name} added to your cart.`);
      navigate('/customer/cart');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not add this cake to cart.');
    } finally {
      setAddingId(null);
    }
  };

  const addSavedDesign = async (design: SavedDesign) => {
    if (!isCustomer) {
      notify('Please sign in as a customer to add saved designs.');
      navigate('/login');
      return;
    }
    setAddingId(design.id);
    try {
      await api('/cart', {
        method: 'POST',
        body: JSON.stringify({ designId: design.id }),
      });
      notify(`${design.name} added to your cart.`);
      navigate('/customer/cart');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not add saved design to cart.');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div ref={rootRef} className="clx-page storefront-page">
      {toast && <Toast message={toast} />}
      {!loaderDone && <LandingLoadingScreen onComplete={() => setLoaderDone(true)} />}
      <CustomCursor />
      <LandingHeader session={session} studioPath={studioPath} />
      <main id="main-content">
        <LandingHero studioPath={studioPath} />
        <EditorialIntro studioPath={studioPath} />
        <HowItWorksSection />
        <StudioShowcase studioPath={studioPath} />
        <CakeTemplateShowcase studioPath={studioPath} />
        <CapabilitySection />
        <TrustSection />
        <CakeCatalogue
          cakes={cakes}
          loading={loadingCakes}
          addingId={addingId}
          studioPath={studioPath}
          onAdd={addReadyCake}
        />
        <CakeInspirationGallery studioPath={studioPath} />
        <SavedDesignShowcase
          isCustomer={isCustomer}
          designs={savedDesigns}
          loading={loadingDesigns}
          error={designError}
          addingId={addingId}
          studioPath={studioPath}
          summary={getSavedDesignSummary}
          onAdd={addSavedDesign}
        />
        <BrandStorySection />
        <LandingContactCTA studioPath={studioPath} />
      </main>
      <LandingFooter />
    </div>
  );
}
