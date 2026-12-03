import { Suspense, useState, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, Sparkles } from '@react-three/drei';
import { Link } from 'react-router-dom';
import { Compass, Palette, Sparkles as SparklesIcon, Check } from 'lucide-react';
import Cake3D from '../Cake3D';
import { formatCurrency } from '../../config/business';
import { getSizeScale } from '../../lib/cakePricing';
import {
  cakeDesignV2ToLegacy,
  migrateLegacyDesignToV2,
  DEFAULT_DESIGN,
  OCCASION_PRESETS,
  type CakeDesign,
  type OccasionType,
} from '../../types/cakeDesign';

interface HeroPreset {
  id: string;
  name: string;
  badge: string;
  price: number;
  occasion: OccasionType;
  preset: Partial<CakeDesign>;
}

const HERO_PRESETS: HeroPreset[] = [
  {
    id: 'ivory-pearl',
    name: 'Ivory Wedding Pearl',
    badge: 'Luxury Signature',
    price: 14500,
    occasion: 'wedding',
    preset: {
      ...OCCASION_PRESETS.wedding,
      size: '10',
      tiers: 3,
      shape: 'round',
      frostingColor: '#fffdfa',
      frostingFlavor: 'Vanilla Bean Buttercream',
      decoration: 'pearls',
      decorationColor: '#d4a03a',
      cakeStand: 'marble',
    },
  },
  {
    id: 'blush-rosette',
    name: 'Blush Strawberry Rosette',
    badge: 'Best Seller',
    price: 6800,
    occasion: 'birthday',
    preset: {
      ...OCCASION_PRESETS.birthday,
      size: '8',
      tiers: 2,
      shape: 'round',
      frostingColor: '#fbcfe8',
      frostingFlavor: 'Wild Strawberry Cream',
      decoration: 'flowers',
      decorationColor: '#dc2626',
      cakeStand: 'silver',
    },
  },
  {
    id: 'midnight-cocoa',
    name: 'Midnight Cocoa & Gold',
    badge: 'Celebration Dark',
    price: 10200,
    occasion: 'graduation',
    preset: {
      ...OCCASION_PRESETS.graduation,
      size: '10',
      tiers: 2,
      shape: 'round',
      frostingColor: '#1c130e',
      frostingFlavor: 'Belgian Dark Truffle',
      accentColor: '#eab308',
      decoration: 'stars',
      decorationColor: '#eab308',
      topper: 'star',
      cakeStand: 'wood',
    },
  },
  {
    id: 'golden-caramel',
    name: 'Golden Caramel Heart',
    badge: 'Anniversary Special',
    price: 8200,
    occasion: 'anniversary',
    preset: {
      ...OCCASION_PRESETS.anniversary,
      size: '8',
      tiers: 2,
      shape: 'heart',
      frostingColor: '#c2853a',
      frostingFlavor: 'Salted Caramel Silk',
      decoration: 'gold-balls',
      decorationColor: '#eab308',
      cakeStand: 'marble',
    },
  },
];

function HeroCakeScene({ preset }: { preset: HeroPreset }) {
  const design = useMemo(() => {
    const legacy: CakeDesign = {
      ...DEFAULT_DESIGN,
      ...preset.preset,
      occasion: preset.occasion,
      isRotating: false,
    };
    return migrateLegacyDesignToV2(legacy, preset.name);
  }, [preset]);

  const legacyPreview = useMemo(() => cakeDesignV2ToLegacy(design), [design]);
  const sizeScale = useMemo(() => getSizeScale(legacyPreview.size), [legacyPreview.size]);

  return (
    <>
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 4]} intensity={1.35} />
      <pointLight position={[-4, 3, -3]} color="#fed7aa" intensity={0.75} />
      <pointLight position={[3, -1, 3]} color="#fde68a" intensity={0.4} />

      <Sparkles count={30} scale={3.4} size={2.6} speed={0.35} color="#f59e0b" opacity={0.65} />

      <group position={[0, -0.15, 0]}>
        <Cake3D
          designV2={design}
          color={legacyPreview.frostingColor}
          tiers={legacyPreview.tiers}
          shape={legacyPreview.shape}
          sizeScale={sizeScale * 0.92}
          frostingStyle={legacyPreview.frostingStyle}
          frostingTexture={legacyPreview.frostingTexture}
          ombreColor={legacyPreview.ombreColor}
          filling={legacyPreview.filling}
          borderStyle={legacyPreview.borderStyle}
          accentColor={legacyPreview.accentColor}
          decoration={legacyPreview.decoration}
          decorationColor={legacyPreview.decorationColor}
          topper={legacyPreview.topper}
          topperNumber={legacyPreview.topperNumber}
          message={legacyPreview.message}
          messageFont={legacyPreview.messageFont}
          messageColor={legacyPreview.messageColor}
          cakeStand={legacyPreview.cakeStand}
          isRotating={false}
        />
      </group>

      <ContactShadows position={[0, -1.05, 0]} opacity={0.42} scale={4.8} blur={2.4} far={2.4} color="#431407" />
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate
        autoRotateSpeed={1.1}
        minPolarAngle={Math.PI / 3.4}
        maxPolarAngle={Math.PI / 1.85}
      />
    </>
  );
}

export default function HeroCakeCanvas({ studioPath = '/studio' }: { studioPath?: string }) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const current = HERO_PRESETS[selectedIdx];

  return (
    <div className="hero-3d-wrapper" aria-label="Interactive 3D Cake Customizer Preview">
      {/* Top Floating Badges */}
      <div className="hero-3d-badge-row">
        <span className="hero-3d-badge-tech">
          <SparklesIcon size={13} /> Live 3D Customizer
        </span>
        <span className="hero-3d-badge-price">
          {formatCurrency(current.price)}
        </span>
      </div>

      {/* 3D Canvas Area */}
      <div className="hero-3d-canvas-container">
        <Suspense
          fallback={
            <div className="hero-3d-fallback">
              <div className="hero-3d-fallback-spinner" />
              <span>Rendering 3D Bakery Engine…</span>
            </div>
          }
        >
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 0.5, 3.5], fov: 45 }}
            style={{ width: '100%', height: '100%' }}
          >
            <HeroCakeScene preset={current} />
          </Canvas>
        </Suspense>

        {/* Orbit hint overlay */}
        <div className="hero-3d-orbit-hint">
          <Compass size={13} />
          <span>Drag to orbit 360° · Auto-rotating</span>
        </div>
      </div>

      {/* Interactive Preset Switcher */}
      <div className="hero-3d-footer">
        <div className="hero-3d-preset-label">
          <small>Interactive Presets</small>
          <strong>{current.name}</strong>
        </div>
        <div className="hero-3d-pills" role="tablist" aria-label="Hero 3D Cake Presets">
          {HERO_PRESETS.map((p, idx) => {
            const isActive = idx === selectedIdx;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedIdx(idx)}
                className={`hero-3d-pill ${isActive ? 'active' : ''}`}
              >
                {isActive && <Check size={12} className="pill-check" />}
                <span>{p.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        <Link to={studioPath} className="hero-3d-cta-link">
          <Palette size={14} /> Open full 3D studio
        </Link>
      </div>
    </div>
  );
}
