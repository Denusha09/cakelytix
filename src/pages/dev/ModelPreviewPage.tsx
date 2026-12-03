import { useState, useEffect, useMemo, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Center, useGLTF, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  Box, 
  Layers, 
  RotateCw, 
  Search, 
  ArrowLeft, 
  Sparkles,
  Info,
  ShieldCheck,
  Tag
} from 'lucide-react';

interface AssetMetadata {
  id: string;
  name: string;
  type: string;
  category: string;
  keywords: string[];
  colors: string[];
  modelPath: string;
  thumbnailPath: string | null;
  price: number | null;
  enabled: boolean;
  conversionRequired: boolean;
  license: {
    name: string | null;
    author: string | null;
    source: string | null;
  };
}

interface ManifestResponse {
  version: string;
  totalAssets: number;
  assets: AssetMetadata[];
}

interface ModelStats {
  meshes: number;
  triangles: number;
  vertices: number;
  materials: string[];
  dimensions: [number, number, number];
}

function ModelMesh({ 
  path, 
  wireframe, 
  onStatsComputed 
}: { 
  path: string; 
  wireframe: boolean; 
  onStatsComputed: (stats: ModelStats) => void;
}) {
  const { scene } = useGLTF(path);
  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    let meshCount = 0;
    let triangleCount = 0;
    let vertexCount = 0;
    const materialNames = new Set<string>();

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        meshCount++;
        child.castShadow = true;
        child.receiveShadow = true;

        if (child.geometry) {
          const geom = child.geometry;
          if (geom.index) {
            triangleCount += geom.index.count / 3;
          } else if (geom.attributes.position) {
            triangleCount += geom.attributes.position.count / 3;
          }
          if (geom.attributes.position) {
            vertexCount += geom.attributes.position.count;
          }
        }

        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((mat) => {
          if (mat && mat.name) materialNames.add(mat.name);
          if (mat && 'wireframe' in mat) {
            (mat as THREE.MeshStandardMaterial).wireframe = wireframe;
          }
        });
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);

    onStatsComputed({
      meshes: meshCount,
      triangles: Math.round(triangleCount),
      vertices: vertexCount,
      materials: Array.from(materialNames),
      dimensions: [
        Number(size.x.toFixed(2)), 
        Number(size.y.toFixed(2)), 
        Number(size.z.toFixed(2))
      ],
    });

    return clone;
  }, [scene, wireframe, onStatsComputed]);

  useEffect(() => {
    return () => {
      clonedScene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.geometry) child.geometry.dispose();
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          materials.forEach((mat) => {
            if (mat) {
              if ('map' in mat && (mat as THREE.MeshStandardMaterial).map) {
                (mat as THREE.MeshStandardMaterial).map?.dispose();
              }
              mat.dispose();
            }
          });
        }
      });
    };
  }, [clonedScene]);

  return (
    <Center top>
      <primitive object={clonedScene} />
    </Center>
  );
}

function LoadingBadge() {
  return (
    <Html center>
      <div style={{
        background: 'rgba(30, 24, 20, 0.85)',
        color: '#fef3c7',
        padding: '8px 16px',
        borderRadius: '20px',
        fontSize: '0.85rem',
        fontWeight: 500,
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        backdropFilter: 'blur(4px)',
        border: '1px solid rgba(245, 158, 11, 0.3)'
      }}>
        <RotateCw className="spin" size={14} /> Loading 3D Model...
      </div>
    </Html>
  );
}

export default function ModelPreviewPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [assets, setAssets] = useState<AssetMetadata[]>([]);
  const [loadingManifest, setLoadingManifest] = useState(true);
  const [errorManifest, setErrorManifest] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'cake' | 'decoration'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [selectedAsset, setSelectedAsset] = useState<AssetMetadata | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [stats, setStats] = useState<ModelStats | null>(null);

  // Load candidate manifest
  useEffect(() => {
    async function loadManifest() {
      try {
        setLoadingManifest(true);
        const res = await fetch('/models/manifest.json');
        if (!res.ok) {
          throw new Error(`Failed to load asset manifest: ${res.status} ${res.statusText}`);
        }
        const data: ManifestResponse = await res.json();
        setAssets(data.assets || []);

        const initialModelId = searchParams.get('model');
        if (initialModelId) {
          const match = (data.assets || []).find((a) => a.id === initialModelId);
          if (match) {
            setSelectedAsset(match);
          } else if ((data.assets || []).length > 0) {
            setSelectedAsset(data.assets[0]);
          }
        } else if ((data.assets || []).length > 0) {
          setSelectedAsset(data.assets[0]);
        }
      } catch (err) {
        setErrorManifest(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingManifest(false);
      }
    }
    loadManifest();
  }, [searchParams]);

  // Sync selected asset with URL param
  const handleSelectAsset = (asset: AssetMetadata) => {
    setSelectedAsset(asset);
    setStats(null);
    setSearchParams({ model: asset.id });
  };

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (typeFilter === 'all' || a.type === typeFilter) {
        set.add(a.category);
      }
    });
    return Array.from(set).sort();
  }, [assets, typeFilter]);

  // Filtered assets
  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = a.name.toLowerCase().includes(q);
        const matchesId = a.id.toLowerCase().includes(q);
        const matchesKeywords = a.keywords.some((k) => k.toLowerCase().includes(q));
        if (!matchesName && !matchesId && !matchesKeywords) return false;
      }
      return true;
    });
  }, [assets, typeFilter, categoryFilter, searchQuery]);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      width: '100vw',
      background: '#120d0b',
      color: '#f8f4eb',
      fontFamily: 'Inter, system-ui, sans-serif',
      overflow: 'hidden'
    }}>
      {/* Dev Header */}
      <header style={{
        height: '56px',
        borderBottom: '1px solid #2d2420',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        background: '#1a1310'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Link to="/" style={{
            color: '#c4975c',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            textDecoration: 'none',
            fontSize: '0.85rem'
          }}>
            <ArrowLeft size={16} /> Cakelytix
          </Link>
          <div style={{ width: '1px', height: '18px', background: '#3b2f29' }} />
          <h1 style={{
            fontSize: '1rem',
            fontWeight: 600,
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <Box size={18} color="#e07a5f" />
            3D Model Asset Inspector
            <span style={{
              fontSize: '0.7rem',
              background: '#b45309',
              color: '#fff',
              padding: '2px 6px',
              borderRadius: '4px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              Dev Only
            </span>
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.85rem' }}>
          <span style={{ color: '#a89d91' }}>
            Catalogue: <strong>{assets.length}</strong> candidate assets
          </span>
          {selectedAsset && (
            <span style={{
              background: '#2d2420',
              padding: '4px 10px',
              borderRadius: '12px',
              border: '1px solid #3d312b',
              color: '#d6a066',
              fontSize: '0.75rem'
            }}>
              Active: {selectedAsset.id}
            </span>
          )}
        </div>
      </header>

      {/* Main Dev Layout */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Sidebar: Asset Explorer */}
        <div style={{
          width: '320px',
          borderRight: '1px solid #2d2420',
          background: '#16100d',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Filters */}
          <div style={{ padding: '14px', borderBottom: '1px solid #2d2420', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              background: '#221915',
              border: '1px solid #3b2e27',
              borderRadius: '6px',
              padding: '6px 10px',
              gap: '8px'
            }}>
              <Search size={14} color="#a89d91" />
              <input
                type="text"
                placeholder="Search models..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#f8f4eb',
                  outline: 'none',
                  fontSize: '0.85rem',
                  width: '100%'
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {(['all', 'cake', 'decoration'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => { setTypeFilter(t); setCategoryFilter('all'); }}
                  style={{
                    flex: 1,
                    padding: '6px 0',
                    fontSize: '0.75rem',
                    borderRadius: '4px',
                    border: '1px solid',
                    borderColor: typeFilter === t ? '#e07a5f' : '#2d2420',
                    background: typeFilter === t ? 'rgba(224, 122, 95, 0.15)' : '#1e1612',
                    color: typeFilter === t ? '#f8f4eb' : '#a89d91',
                    cursor: 'pointer',
                    textTransform: 'capitalize'
                  }}
                >
                  {t}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{
                width: '100%',
                padding: '6px 10px',
                background: '#221915',
                border: '1px solid #3b2e27',
                color: '#f8f4eb',
                borderRadius: '6px',
                fontSize: '0.8rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="all">All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Model Item List */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
            {loadingManifest ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#a89d91', fontSize: '0.85rem' }}>
                Loading asset manifest...
              </div>
            ) : errorManifest ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#f87171', fontSize: '0.85rem' }}>
                {errorManifest}
              </div>
            ) : filteredAssets.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#a89d91', fontSize: '0.85rem' }}>
                No assets match your filters.
              </div>
            ) : (
              filteredAssets.map((asset) => {
                const isSelected = selectedAsset?.id === asset.id;
                return (
                  <button
                    key={asset.id}
                    onClick={() => handleSelectAsset(asset)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '6px',
                      border: '1px solid',
                      borderColor: isSelected ? '#c4975c' : 'transparent',
                      background: isSelected ? 'rgba(196, 151, 92, 0.12)' : 'transparent',
                      color: isSelected ? '#f8f4eb' : '#d1c7bc',
                      cursor: 'pointer',
                      marginBottom: '4px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 500, fontSize: '0.85rem' }}>{asset.name}</span>
                      <span style={{
                        fontSize: '0.65rem',
                        padding: '1px 5px',
                        borderRadius: '3px',
                        background: asset.type === 'cake' ? '#b45309' : '#374151',
                        color: '#fff',
                        textTransform: 'uppercase'
                      }}>
                        {asset.type}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.72rem', color: '#8c7d72' }}>
                      {asset.category} &bull; {asset.id}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Center: 3D Viewport */}
        <div style={{ flex: 1, position: 'relative', background: '#19120e' }}>
          {selectedAsset ? (
            <Canvas
              shadows
              camera={{ position: [2.5, 2.5, 3.5], fov: 45 }}
              style={{ width: '100%', height: '100%' }}
            >
              <color attach="background" args={['#18120e']} />
              
              {/* Studio Lights */}
              <ambientLight intensity={1.2} />
              <directionalLight
                position={[5, 8, 4]}
                intensity={2.2}
                castShadow
                shadow-mapSize-width={1024}
                shadow-mapSize-height={1024}
              />
              <directionalLight position={[-4, 4, -4]} intensity={0.9} color="#ffd1aa" />
              <pointLight position={[0, 4, 0]} intensity={1.0} color="#fff" />

              {/* Floor Pedestal Grid */}
              <gridHelper args={[10, 20, '#5a463a', '#2d231d']} position={[0, -0.01, 0]} />
              <ContactShadows position={[0, -0.02, 0]} opacity={0.65} scale={8} blur={1.8} far={3} color="#000" />

              <Suspense fallback={<LoadingBadge />}>
                <ModelMesh
                  key={selectedAsset.id}
                  path={selectedAsset.modelPath}
                  wireframe={wireframe}
                  onStatsComputed={setStats}
                />
              </Suspense>

              <OrbitControls
                makeDefault
                autoRotate={autoRotate}
                autoRotateSpeed={1.5}
                minDistance={0.5}
                maxDistance={25}
              />
            </Canvas>
          ) : (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#8c7d72',
              fontSize: '0.9rem'
            }}>
              Select an asset from the sidebar to inspect
            </div>
          )}

          {/* Viewport Floating Controls */}
          <div style={{
            position: 'absolute',
            bottom: '20px',
            left: '20px',
            display: 'flex',
            gap: '8px',
            background: 'rgba(22, 16, 13, 0.85)',
            padding: '6px 10px',
            borderRadius: '8px',
            border: '1px solid #3b2e27',
            backdropFilter: 'blur(8px)'
          }}>
            <button
              onClick={() => setAutoRotate(!autoRotate)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: autoRotate ? '#e07a5f' : 'transparent',
                color: autoRotate ? '#fff' : '#d1c7bc',
                border: 'none',
                padding: '6px 10px',
                borderRadius: '4px',
                fontSize: '0.75rem',
                cursor: 'pointer'
              }}
            >
              <RotateCw size={13} />
              Auto Rotate
            </button>
            <button
              onClick={() => setWireframe(!wireframe)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: wireframe ? '#e07a5f' : 'transparent',
                color: wireframe ? '#fff' : '#d1c7bc',
                border: 'none',
                padding: '6px 10px',
                borderRadius: '4px',
                fontSize: '0.75rem',
                cursor: 'pointer'
              }}
            >
              <Layers size={13} />
              Wireframe
            </button>
          </div>
        </div>

        {/* Right Sidebar: Asset Inspector & Stats */}
        <div style={{
          width: '320px',
          borderLeft: '1px solid #2d2420',
          background: '#16100d',
          overflowY: 'auto',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}>
          {selectedAsset ? (
            <>
              <div>
                <h3 style={{ margin: '0 0 6px 0', fontSize: '1.1rem', color: '#f8f4eb' }}>
                  {selectedAsset.name}
                </h3>
                <span style={{ fontSize: '0.75rem', color: '#a89d91' }}>
                  ID: <code style={{ color: '#d6a066' }}>{selectedAsset.id}</code>
                </span>
              </div>

              {/* Status Banner */}
              <div style={{
                background: '#221915',
                border: '1px solid #3b2e27',
                borderRadius: '8px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem' }}>
                  <ShieldCheck size={16} color="#e07a5f" />
                  <strong>Catalogue Status</strong>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#d1c7bc', lineHeight: 1.5 }}>
                  Candidate Asset &bull; <span style={{ color: '#f87171' }}>enabled: false</span>
                  <br />
                  <span style={{ color: '#8c7d72' }}>
                    Requires visual verification before enabling in production customizer.
                  </span>
                </div>
              </div>

              {/* Geometry Statistics */}
              <div style={{
                background: '#221915',
                border: '1px solid #3b2e27',
                borderRadius: '8px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem' }}>
                  <Sparkles size={16} color="#c4975c" />
                  <strong>Runtime Geometry Stats</strong>
                </div>
                {stats ? (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '8px',
                    fontSize: '0.75rem'
                  }}>
                    <div style={{ background: '#1a1310', padding: '6px 8px', borderRadius: '4px' }}>
                      <div style={{ color: '#8c7d72' }}>Triangles</div>
                      <div style={{
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        color: stats.triangles > 50000 ? '#f87171' : '#34d399'
                      }}>
                        {stats.triangles.toLocaleString()}
                      </div>
                    </div>
                    <div style={{ background: '#1a1310', padding: '6px 8px', borderRadius: '4px' }}>
                      <div style={{ color: '#8c7d72' }}>Vertices</div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#f8f4eb' }}>
                        {stats.vertices.toLocaleString()}
                      </div>
                    </div>
                    <div style={{ background: '#1a1310', padding: '6px 8px', borderRadius: '4px' }}>
                      <div style={{ color: '#8c7d72' }}>Meshes</div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#f8f4eb' }}>
                        {stats.meshes}
                      </div>
                    </div>
                    <div style={{ background: '#1a1310', padding: '6px 8px', borderRadius: '4px' }}>
                      <div style={{ color: '#8c7d72' }}>Dimensions (m)</div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#c4975c' }}>
                        {stats.dimensions.join(' × ')}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.75rem', color: '#8c7d72' }}>Computing stats...</div>
                )}
              </div>

              {/* Path & Manifest Info */}
              <div style={{
                background: '#221915',
                border: '1px solid #3b2e27',
                borderRadius: '8px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                fontSize: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem' }}>
                  <Info size={16} color="#60a5fa" />
                  <strong>Asset Metadata</strong>
                </div>
                <div>
                  <span style={{ color: '#8c7d72' }}>Model Path:</span>
                  <div style={{ wordBreak: 'break-all', color: '#d6a066', marginTop: '2px' }}>
                    {selectedAsset.modelPath}
                  </div>
                </div>
                <div>
                  <span style={{ color: '#8c7d72' }}>Category:</span> {selectedAsset.category}
                </div>
                <div>
                  <span style={{ color: '#8c7d72' }}>Type:</span> {selectedAsset.type}
                </div>
                <div>
                  <span style={{ color: '#8c7d72' }}>License:</span>{' '}
                  {selectedAsset.license?.name || 'CC0 1.0 Universal'}
                </div>
                <div>
                  <span style={{ color: '#8c7d72' }}>Author:</span>{' '}
                  {selectedAsset.license?.author || 'Kenney / Public 3D Assets'}
                </div>
              </div>

              {/* Keywords */}
              <div>
                <div style={{
                  fontSize: '0.75rem',
                  color: '#8c7d72',
                  marginBottom: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <Tag size={12} /> Keywords
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {selectedAsset.keywords.map((k) => (
                    <span
                      key={k}
                      style={{
                        fontSize: '0.7rem',
                        background: '#221915',
                        border: '1px solid #3b2e27',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        color: '#a89d91'
                      }}
                    >
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div style={{ color: '#8c7d72', fontSize: '0.85rem' }}>No asset selected.</div>
          )}
        </div>
      </div>
    </div>
  );
}
