import { Component, Suspense, useMemo, useEffect, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { Box, Check, ExternalLink, Info, Sparkles, X } from 'lucide-react';
import type { DesignAsset } from '../../lib/designAssets';
import { formatAssetPrice } from '../../lib/designAssets';

interface AssetPreviewModalProps {
  asset: DesignAsset | null;
  onClose: () => void;
  onApply: (asset: DesignAsset) => void;
  isApplied?: boolean;
}

class PreviewErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <mesh>
          <boxGeometry args={[0.8, 0.5, 0.8]} />
          <meshStandardMaterial color="#ef4444" roughness={0.45} />
        </mesh>
      );
    }
    return this.props.children;
  }
}

function PreviewModel({ path }: { path: string }) {
  const { scene } = useGLTF(path);

  const clone = useMemo(() => {
    const next = scene.clone(true);
    const box = new THREE.Box3().setFromObject(next);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetDim = 2.2;
    const s = targetDim / maxDim;
    next.scale.set(s, s, s);

    const center = new THREE.Vector3();
    box.getCenter(center);
    next.position.x = -center.x * s;
    next.position.z = -center.z * s;
    next.position.y = -box.min.y * s - 0.7;

    next.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return next;
  }, [scene]);

  useEffect(() => {
    return () => {
      clone.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    };
  }, [clone]);

  return <primitive object={clone} />;
}

export default function AssetPreviewModal({
  asset,
  onClose,
  onApply,
  isApplied = false,
}: AssetPreviewModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!asset) return null;

  const isTemplate = asset.type === 'cake';
  const actionLabel = isTemplate ? 'Apply Template' : 'Add to Cake';

  return (
    <div className="asset-preview-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="asset-preview-modal-card glass-card" onClick={(e) => e.stopPropagation()}>
        <header className="asset-preview-modal-header">
          <div className="asset-preview-modal-title">
            <span className={`asset-badge asset-badge-${asset.type}`}>
              {isTemplate ? 'Cake Template' : '3D Decoration'}
            </span>
            <h3>{asset.name}</h3>
          </div>
          <button
            type="button"
            className="asset-preview-modal-close"
            onClick={onClose}
            aria-label="Close preview"
          >
            <X size={18} />
          </button>
        </header>

        <div className="asset-preview-modal-body">
          <div className="asset-preview-canvas-container">
            <Canvas
              camera={{ position: [0, 1.2, 3.2], fov: 45 }}
              shadows
              gl={{ alpha: true, antialias: true }}
            >
              <ambientLight intensity={0.8} />
              <directionalLight position={[5, 8, 5]} intensity={1.5} castShadow />
              <pointLight position={[-5, 3, -5]} intensity={0.6} />
              <pointLight position={[0, -2, 2]} intensity={0.3} color="#facc15" />
              <PreviewErrorBoundary>
                <Suspense
                  fallback={
                    <mesh>
                      <sphereGeometry args={[0.4, 16, 16]} />
                      <meshStandardMaterial color="#c2853a" wireframe />
                    </mesh>
                  }
                >
                  <PreviewModel path={asset.modelPath} />
                </Suspense>
              </PreviewErrorBoundary>
              <OrbitControls
                autoRotate
                autoRotateSpeed={1.8}
                enablePan={false}
                minDistance={1.6}
                maxDistance={5.5}
                maxPolarAngle={Math.PI / 2 + 0.1}
              />
            </Canvas>
            <span className="asset-preview-canvas-hint">Drag to rotate &bull; Scroll to zoom</span>
          </div>

          <div className="asset-preview-meta-pane">
            <div className="asset-preview-tags">
              <span className="asset-meta-tag category-tag">
                <Box size={13} />
                {asset.category}
              </span>
              <span className="asset-meta-tag size-tag">
                {asset.formattedSize || 'Optimized 3D'}
              </span>
              <span className="asset-meta-tag price-tag pending">
                {formatAssetPrice(asset.price)}
              </span>
            </div>

            {asset.price === null && (
              <div className="asset-pending-notice">
                <Info size={14} />
                <span>
                  This curated 3D model has a server-configured bakery price and will be recalculated again before checkout.
                </span>
              </div>
            )}

            <div className="asset-preview-license-box">
              <h4>Licensing & Provenance</h4>
              <p>
                <strong>License:</strong> {asset.license.name}
              </p>
              <p>
                <strong>Author / Creator:</strong> {asset.license.author}
              </p>
              {asset.license.source && (
                <p className="asset-license-source">
                  <ExternalLink size={12} />
                  <span>{asset.license.source}</span>
                </p>
              )}
            </div>

            {asset.keywords && asset.keywords.length > 0 && (
              <div className="asset-preview-keywords">
                {asset.keywords.slice(0, 6).map((k) => (
                  <span key={k} className="keyword-chip">
                    #{k}
                  </span>
                ))}
              </div>
            )}

            <div className="asset-preview-actions">
              <button
                type="button"
                className={`btn btn-primary asset-action-btn ${isApplied ? 'applied' : ''}`}
                onClick={() => {
                  onApply(asset);
                  onClose();
                }}
              >
                {isApplied ? (
                  <>
                    <Check size={16} />
                    Applied
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    {actionLabel}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
