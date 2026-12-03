import { useRef, useState, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { AlertCircle, Cake, Columns, Eye, Maximize2, Minimize2, MousePointer, Move, Sparkles, ZoomIn } from 'lucide-react';
import Cake3D from '../Cake3D';
import type { CakeDesignV2 } from '../../types/cakeDesign';
import { cakeDesignV2ToLegacy } from '../../types/cakeDesign';
import { getSizeScale } from '../../lib/cakePricing';
import { ProtectedImage } from '../common/ProtectedImage';
import type { StudioStage } from './StudioProgress';

export interface StudioCanvasProps {
  design: CakeDesignV2;
  currentStage: StudioStage;
  servings: number | string;
  stageMode: '3d' | '2d' | 'side-by-side';
  onStageModeChange: (mode: '3d' | '2d' | 'side-by-side') => void;
}

function getPreviewFailureMessage(category?: string | null): string {
  if (category === 'quota_exhausted') {
    return 'AI preview generation is temporarily unavailable because the provider quota has been reached. Your editable 3D design is safely saved. Please try again later.';
  }
  if (category === 'rate_limited') {
    return 'AI preview generation is temporarily busy due to rate limits. Your design is safely saved. Please wait a moment and try again.';
  }
  if (category === 'configuration_error') {
    return 'AI preview generation credentials are not configured. Your editable 3D design is safely saved.';
  }
  if (category === 'invalid_response') {
    return 'AI image generation returned an invalid response. Please try again.';
  }
  return 'AI preview generation is temporarily unavailable. Your editable 3D design is safely saved. Please try again later.';
}

function CameraRig({ position }: { position: [number, number, number] }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(position[0], position[1], position[2]);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, position]);
  return null;
}

export default function StudioCanvas({
  design,
  currentStage,
  servings,
  stageMode,
  onStageModeChange,
}: StudioCanvasProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);

  const tierCount = design.tiers.length;
  const legacyDesign = cakeDesignV2ToLegacy(design);
  const sizeScale = getSizeScale(legacyDesign.size);
  const cameraPosition: [number, number, number] = [0, 0.28 * sizeScale, 5.0 * sizeScale];

  const hasGeneratedImage = Boolean(design.preview_image_url);

  return (
    <div
      ref={containerRef}
      className={`studio-canvas-card ${isFullscreen ? 'fullscreen' : ''}`}
      style={{
        background: 'radial-gradient(circle at 50% 36%, #faf7f2 0%, #ede6d8 100%)',
      }}
    >
      {/* HUD Top Left: Info pill or Stage 4 3D/2D switch */}
      <div className="studio-hud-top-left">
        {currentStage === 4 ? (
          <div className="studio-stage4-view-toggle">
            <button
              type="button"
              className={`studio-stage4-tab ${stageMode === '3d' ? 'active' : ''}`}
              onClick={() => onStageModeChange('3d')}
            >
              <Eye size={13} />
              <span>3D Design</span>
            </button>
            <button
              type="button"
              className={`studio-stage4-tab ${stageMode === '2d' || stageMode === 'side-by-side' ? 'active' : ''}`}
              onClick={() => onStageModeChange('2d')}
            >
              <span>2D AI Preview</span>
            </button>
          </div>
        ) : (
          <div className="studio-hud-pill">
            <Cake size={14} className="text-amber-700" />
            <span>
              {tierCount > 0
                ? `${tierCount} ${tierCount === 1 ? 'tier' : 'tiers'} • ${servings} servings`
                : 'Empty cake board'}
            </span>
          </div>
        )}
      </div>

      {/* HUD Top Right: Fullscreen & Status */}
      <div className="studio-hud-top-right">
        {currentStage === 4 && hasGeneratedImage && (
          <div className="studio-hud-pill" style={{ background: '#ecfdf5', color: '#065f46', borderColor: '#a7f3d0' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#059669' }} />
            <span>Preview ready</span>
          </div>
        )}
        <button
          type="button"
          className="studio-hud-icon-btn"
          onClick={() => setIsFullscreen(!isFullscreen)}
          title={isFullscreen ? 'Exit full screen' : 'Expand full screen'}
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>

      {/* Main Canvas Viewport */}
      {currentStage === 4 && stageMode === '2d' ? (
        hasGeneratedImage ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, position: 'relative' }}>
            {design.preview_status === 'outdated' && (
              <div
                style={{
                  position: 'absolute',
                  top: 16,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                  padding: '6px 14px',
                  borderRadius: 20,
                  fontSize: 12,
                  fontWeight: 600,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  zIndex: 10,
                }}
              >
                <AlertCircle size={14} />
                <span>Outdated preview: Design changed since generation</span>
              </div>
            )}
            <ProtectedImage
              src={design.preview_image_url}
              designId={design.id}
              cacheKey={design.preview_generated_at || design.design_hash}
              alt="AI Realistic Cake Preview"
              style={{
                maxHeight: '100%',
                maxWidth: '100%',
                objectFit: 'contain',
                borderRadius: 14,
                boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
              }}
            />
          </div>
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
            <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#f4ede4', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
              <Sparkles size={26} className="text-amber-700" />
            </div>
            <h4 style={{ margin: '0 0 6px 0', fontSize: 16, fontWeight: 700, color: '#2b1810' }}>
              {design.preview_status === 'failed' ? 'AI Preview Unavailable' : 'No 2D Preview Yet'}
            </h4>
            <p style={{ margin: 0, maxWidth: 380, fontSize: 13, color: '#736257', lineHeight: 1.5 }}>
              {design.preview_status === 'failed'
                ? getPreviewFailureMessage(design.preview_error_category)
                : 'Click "Generate preview" in the review panel to generate a realistic culinary photograph of your cake.'}
            </p>
            <button
              type="button"
              className="studio-stage4-tab"
              style={{ marginTop: 16, background: '#ffffff', border: '1px solid #e2d8cb' }}
              onClick={() => onStageModeChange('3d')}
            >
              <Eye size={13} />
              <span>Return to 3D View</span>
            </button>
          </div>
        )
      ) : currentStage === 4 && stageMode === 'side-by-side' && hasGeneratedImage ? (
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: 16 }}>
          <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#f5efe4' }}>
            <Canvas
              shadows
              gl={{ alpha: true, antialias: true }}
              camera={{ position: cameraPosition, fov: 45 }}
            >
              <ambientLight intensity={0.9} color="#fffaf5" />
              <pointLight position={[5, 6, 5]} intensity={1.5} castShadow />
              <pointLight position={[-5, 4, -4]} intensity={0.6} color="#ffe8d6" />
              <Cake3D
                designV2={design}
                color={legacyDesign.frostingColor}
                tiers={legacyDesign.tiers}
                shape={legacyDesign.shape}
              />
              <OrbitControls makeDefault target={[0, 0, 0]} enableZoom minDistance={2.5} maxDistance={7} />
            </Canvas>
          </div>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 12, overflow: 'hidden', background: '#ffffff', padding: 12 }}>
            {design.preview_status === 'outdated' && (
              <div
                style={{
                  position: 'absolute',
                  top: 10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#fef3c7',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                  padding: '4px 10px',
                  borderRadius: 12,
                  fontSize: 11,
                  fontWeight: 600,
                  zIndex: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <AlertCircle size={12} />
                <span>Outdated preview</span>
              </div>
            )}
            <ProtectedImage
              src={design.preview_image_url}
              designId={design.id}
              cacheKey={design.preview_generated_at || design.design_hash}
              alt="AI Realistic Cake Preview"
              style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: 10 }}
            />
          </div>
        </div>
      ) : (
        /* Permanent 3D Three.js Viewport */
        <div className="studio-canvas-three-wrap">
          <Canvas
            shadows
            gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
            camera={{ position: cameraPosition, fov: 45 }}
            onCreated={({ gl }) => {
              canvasElementRef.current = gl.domElement;
            }}
          >
            <CameraRig position={cameraPosition} />
            <ambientLight intensity={0.92} color="#fffaf5" />
            <pointLight position={[5, 6, 5]} intensity={1.5} castShadow />
            <pointLight position={[-5, 4, -4]} intensity={0.65} color="#ffe8d6" />
            <directionalLight position={[0, 6, 2]} intensity={0.8} />
            <Cake3D
              designV2={design}
              color={legacyDesign.frostingColor}
              tiers={legacyDesign.tiers}
              shape={legacyDesign.shape}
            />
            <OrbitControls
              makeDefault
              target={[0, 0, 0]}
              enableZoom
              minDistance={2.6}
              maxDistance={7.2}
              minPolarAngle={Math.PI / 6}
              maxPolarAngle={Math.PI / 1.7}
            />
          </Canvas>
        </div>
      )}

      {/* Floating "Your cake so far" card (Stage 2) */}
      {currentStage === 2 && tierCount > 0 && (
        <div className="studio-hud-cake-so-far">
          <h6>Your cake so far</h6>
          {design.tiers.map((tier, idx) => (
            <div key={tier.id} className="studio-hud-tier-summary">
              <span className="studio-hud-swatch" style={{ backgroundColor: tier.frosting.color || '#fff7ed' }} />
              <span>
                Tier {idx + 1}: {tier.spongeFlavorId || 'Vanilla'} • {tier.fillingId || 'Buttercream'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Stage 4 Disclaimer & Side-by-side Button */}
      {currentStage === 4 && (
        <>
          <div className="studio-stage4-disclaimer">
            {stageMode === '2d'
              ? 'ⓘ AI-generated 2D visualization. The final handcrafted cake may contain minor visual differences.'
              : stageMode === 'side-by-side'
              ? 'ⓘ 3D design preview (left) & AI-generated 2D visualization (right). The final handcrafted cake may contain minor visual differences.'
              : 'ⓘ Interactive 3D design preview. The final handcrafted cake may contain minor visual differences.'}
          </div>
          {hasGeneratedImage && (
            <div style={{ position: 'absolute', bottom: 14, right: 16, zIndex: 10 }}>
              <button
                type="button"
                className="studio-hud-pill"
                onClick={() => onStageModeChange(stageMode === 'side-by-side' ? '3d' : 'side-by-side')}
                style={{ cursor: 'pointer' }}
              >
                <Columns size={13} />
                <span>{stageMode === 'side-by-side' ? 'Single View' : 'Compare side by side'}</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Bottom Center Interaction Hints (Stages 1 - 3) */}
      {currentStage !== 4 && (
        <div className="studio-hud-bottom-center">
          <div className="studio-hint-item">
            <MousePointer size={12} />
            <span>Drag to rotate</span>
          </div>
          <div className="studio-hint-divider" />
          <div className="studio-hint-item">
            <ZoomIn size={12} />
            <span>Scroll to zoom</span>
          </div>
          <div className="studio-hint-divider" />
          <div className="studio-hint-item">
            <Move size={12} />
            <span>Pan to move</span>
          </div>
        </div>
      )}
    </div>
  );
}
