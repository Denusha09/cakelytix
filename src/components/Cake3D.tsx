import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type {
  BorderStyle,
  CakeCanvasElement,
  CakeStand,
  CakeDesignV2,
  CakeShape,
  CakeTemplateId,
  CakeTemplatePartId,
  CakeTemplateSelection,
  DecorationType,
  FillingType,
  FrostingStyle,
  FrostingTexture,
  MessageFont,
  TopperType,
} from '../types/cakeDesign';
import { FILLINGS } from '../types/cakeDesign';
import { getDecorationModelPath } from '../lib/designAssets';
import { normalizeShapeId } from '../types/cakeShapes';

class ModelErrorBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[Cake3D] Model failed to render', this.props.label, error);
  }

  render() {
    if (this.state.failed) {
      return (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.18, 0.12, 0.18]} />
            <meshStandardMaterial color="#ef4444" roughness={0.45} />
          </mesh>
          <Html position={[0, 0.22, 0]} center distanceFactor={8}>
            <div className="cake-model-missing">Model failed: {this.props.label}</div>
          </Html>
        </group>
      );
    }
    return this.props.children;
  }
}

export interface Cake3DProps {
  designV2?: CakeDesignV2;
  color: string;
  tiers: number;
  shape: CakeShape;
  tierHeight?: number;
  tierTaper?: number;
  sizeScale?: number;
  frostingStyle?: FrostingStyle;
  frostingTexture?: FrostingTexture;
  ombreColor?: string;
  filling?: FillingType;
  borderStyle?: BorderStyle;
  accentColor?: string;
  decoration?: DecorationType;
  decorationColor?: string;
  topper?: TopperType;
  topperNumber?: number;
  message?: string;
  messageFont?: MessageFont;
  messageColor?: string;
  cakeStand?: CakeStand;
  isRotating?: boolean;
}

export default function Cake3D(props: Cake3DProps) {
  if (props.designV2) return <Cake3DV2 design={props.designV2} />;
  return <LegacyCake3D {...props} />;
}

function Cake3DV2({ design }: { design: CakeDesignV2 }) {
  const groupRef = useRef<THREE.Group>(null);
  const isRotating = design.presentation?.isRotating ?? true;

  useFrame((state) => {
    if (groupRef.current && isRotating) groupRef.current.rotation.y = state.clock.getElapsedTime() * 0.28;
  });

  const rendered: ReactNode[] = [];
  const sortedTiers = design.tiers.slice(0, 4);
  const totalHeight = sortedTiers.reduce((sum, tier) => sum + tier.height, 0);
  let cursorY = -totalHeight / 2;
  const tierTops = new Map<string, { y: number; radius: number; shape: CakeShape; centerY: number; height: number }>();
  const maxDiameter = Math.max(...sortedTiers.map((tier) => tier.diameter), 8);
  const sizeScale = Math.max(0.78, Math.min(1.45, maxDiameter / 8));

  if (design.template && sortedTiers[0]) {
    const tier = sortedTiers[0];
    const templateColor = tier.frosting.color || '#fff7ed';
    tierTops.set(tier.id, { y: 0.52, radius: 0.95 * sizeScale, shape: 'round', centerY: 0, height: 1 });
    rendered.push(
      <TemplateCake key={`template-${design.template.id}`} template={design.template} color={templateColor} accent={tier.frosting.accentColor || '#ffffff'} />
    );
  } else if (sortedTiers.length === 0) {
    // Empty marble cake board awaiting shape selection
  } else {
    sortedTiers.forEach((tier, index) => {
      const height = tier.height;
      const y = cursorY + height / 2;
      const radius = (tier.diameter / 8) * 0.78;
      const shape = tier.shape;
      const normShape = normalizeShapeId(shape);
      const topY = y + height / 2;
      tierTops.set(tier.id, { y: topY, radius, shape: normShape as CakeShape, centerY: y, height });
      cursorY += height;

      rendered.push(
        <group key={tier.id}>
          <mesh position={[0, y, 0]} scale={getShapeScale(shape)} castShadow receiveShadow>
            {normShape === 'shape-square' || normShape === 'shape-rectangle' ? (
              <boxGeometry args={[radius * 2, height, radius * 2]} />
            ) : normShape === 'shape-heart' ? (
              <extrudeGeometry args={[createHeartShape(radius), { depth: height, bevelEnabled: false }]} onUpdate={(geometry) => { geometry.center(); geometry.rotateX(Math.PI / 2); }} />
            ) : normShape === 'shape-hexagon' ? (
              <cylinderGeometry args={[radius, radius, height, 6]} />
            ) : (
              <cylinderGeometry args={[radius, radius, height, 56]} />
            )}
            <meshStandardMaterial {...getFrostingMaterial(tier.frosting.color, tier.frosting.textureId as FrostingTexture, tier.frosting.typeId === 'ganache' ? 'drip' : 'smooth')} />
          </mesh>
          {index > 0 && (
            <mesh position={[0, y - height / 2 + 0.02, 0]} scale={getShapeScale(shape)}>
              {normShape === 'shape-square' || normShape === 'shape-rectangle' ? (
                <boxGeometry args={[radius * 2 + 0.03, 0.035, radius * 2 + 0.03]} />
              ) : normShape === 'shape-hexagon' ? (
                <cylinderGeometry args={[radius + 0.02, radius + 0.02, 0.035, 6]} />
              ) : (
                <torusGeometry args={[radius, 0.028, 8, 48]} />
              )}
              <meshStandardMaterial color={tier.frosting.accentColor || '#ffffff'} roughness={0.22} />
            </mesh>
          )}
          {renderSurfaceFinish(tier.frosting.textureId as FrostingTexture, normShape as CakeShape, radius, topY, tier.frosting.color, tier.frosting.accentColor || '#ffffff')}
          {(normShape === 'shape-round' || normShape === 'shape-oval') && (
            <TierSurfaceTextureLayer
              tierId={tier.id}
              centerY={y}
              topY={topY}
              height={height}
              radius={radius}
              elements={design.surfaceDesign?.elements || []}
            />
          )}
        </group>
      );
    });
  }

  design.decorations.forEach((decoration) => {
    if (decoration.visible === false) return;
    const tier = tierTops.get(decoration.tierId) || tierTops.get(sortedTiers[sortedTiers.length - 1]?.id || '');
    if (!tier) return;
    rendered.push(
      <group
        key={decoration.id}
        position={[decoration.position.x, tier.y + decoration.position.y, decoration.position.z]}
        rotation={[decoration.rotation.x, decoration.rotation.y, decoration.rotation.z]}
        scale={decoration.scale}
      >
        {renderDecorationAsset(decoration.assetId, decoration.color || '#f472b6')}
      </group>
    );
  });

  design.texts.forEach((text) => {
    const tier = tierTops.get(text.tierId) || tierTops.get(sortedTiers[sortedTiers.length - 1]?.id || '');
    if (!tier || !text.value.trim()) return;
    rendered.push(
      <group key={text.id} position={[text.position.x, tier.y + text.position.y, text.position.z]} rotation={[text.rotation.x, text.rotation.y, text.rotation.z]}>
        <CakeMessageTexture text={text.value.slice(0, 32)} font={text.font} color={text.color} width={0.62 * text.size} scale={text.size} />
      </group>
    );
  });

  design.surfaceDesign?.elements.forEach((element) => {
    if (element.visible === false) return;
    const surfaceMatch = element.surfaceId.match(/^(.*)-(top|side)$/);
    const tier = surfaceMatch
      ? tierTops.get(surfaceMatch[1])
      : tierTops.get(sortedTiers[sortedTiers.length - 1]?.id || '') || tierTops.values().next().value;
    if (!tier) return;
    if (!design.template && surfaceMatch && tier.shape === 'round' && surfaceMatch[2] === 'top') return;
    rendered.push(
      <SurfaceCanvasElement3D
        key={element.id}
        element={element}
        tier={tier}
        surfaceType={surfaceMatch?.[2] || (element.surfaceId === 'front' ? 'side' : 'top')}
      />
    );
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]} scale={0.92}>
      {/* White Marble Cake Board */}
      <mesh position={[0, -0.74, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.32 * sizeScale, 1.36 * sizeScale, 0.075, 64]} />
        <meshStandardMaterial color="#faf8f5" roughness={0.22} metalness={0.04} />
      </mesh>
      {/* Gold Rim Base Trim */}
      <mesh position={[0, -0.78, 0]} receiveShadow>
        <cylinderGeometry args={[1.34 * sizeScale, 1.37 * sizeScale, 0.016, 64]} />
        <meshStandardMaterial color="#c59b3f" roughness={0.28} metalness={0.88} />
      </mesh>
      {rendered}
    </group>
  );
}

function TierSurfaceTextureLayer({
  tierId,
  centerY,
  topY,
  height,
  radius,
  elements,
}: {
  tierId: string;
  centerY: number;
  topY: number;
  height: number;
  radius: number;
  elements: CakeCanvasElement[];
}) {
  const topElements = elements.filter((element) => element.visible !== false && element.surfaceId === `${tierId}-top`);
  const sideElements = elements.filter((element) => element.visible !== false && element.surfaceId === `${tierId}-side`);

  return (
    <>
      {topElements.length > 0 && (
        <SurfaceCompositeTextureMesh
          elements={topElements}
          geometry="top"
          position={[0, topY + 0.034, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          args={[radius * 0.96, 96]}
        />
      )}
      {sideElements.length > 0 && (
        <SurfaceCompositeTextureMesh
          elements={sideElements}
          geometry="side"
          position={[0, centerY, 0]}
          rotation={[0, 0, 0]}
          args={[radius + 0.008, radius + 0.008, height * 0.9, 96, 1, true]}
        />
      )}
    </>
  );
}

function SurfaceCompositeTextureMesh({
  elements,
  geometry,
  position,
  rotation,
  args,
}: {
  elements: CakeCanvasElement[];
  geometry: 'top' | 'side';
  position: [number, number, number];
  rotation: [number, number, number];
  args: [number, number] | [number, number, number, number, number, boolean];
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = geometry === 'side' ? 1536 : 1024;
    canvas.height = geometry === 'side' ? 768 : 1024;
    const ctx = canvas.getContext('2d');
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 8;
    result.wrapS = geometry === 'side' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    result.wrapT = THREE.ClampToEdgeWrapping;

    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      elements.forEach((element) => drawCompositeSurfaceElement(ctx, element, canvas, result, geometry));
    }

    result.needsUpdate = true;
    return result;
  }, [elements, geometry]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={position} rotation={rotation} renderOrder={13}>
      {geometry === 'top' ? (
        <circleGeometry args={args as [number, number]} />
      ) : (
        <cylinderGeometry args={args as [number, number, number, number, number, boolean]} />
      )}
      <meshBasicMaterial map={texture} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function drawCompositeSurfaceElement(
  ctx: CanvasRenderingContext2D,
  element: CakeCanvasElement,
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  geometry: 'top' | 'side',
) {
  const draw = (source?: CanvasImageSource) => {
    ctx.save();
    const u = geometry === 'side' ? (element.x + 0.71875) % 1 : element.x;
    ctx.translate(u * canvas.width, element.y * canvas.height);
    ctx.rotate(THREE.MathUtils.degToRad(element.rotation));
    const width = element.width * canvas.width;
    const height = element.height * canvas.height;
    if (source) {
      ctx.drawImage(source, -width / 2, -height / 2, width, height);
    } else {
      const elementCanvas = document.createElement('canvas');
      elementCanvas.width = 512;
      elementCanvas.height = 512;
      const elementCtx = elementCanvas.getContext('2d');
      if (elementCtx) drawSurfaceElementTexture(elementCtx, element);
      ctx.drawImage(elementCanvas, -width / 2, -height / 2, width, height);
    }
    ctx.restore();
    texture.needsUpdate = true;
  };

  if (element.kind === 'image' && element.imageDataUrl) {
    const image = new Image();
    image.onload = () => draw(image);
    image.src = element.imageDataUrl;
    return;
  }
  draw();
}

function SurfaceCanvasElement3D({
  element,
  tier,
  surfaceType,
}: {
  element: CakeCanvasElement;
  tier: { y: number; radius: number; shape: CakeShape };
  surfaceType: string;
}) {
  const rotationRad = THREE.MathUtils.degToRad(element.rotation);
  const radius = tier.radius;
  const width = Math.max(0.12, element.width * radius * 1.7);
  const height = Math.max(0.08, element.height * radius * 1.7);
  const isFront = surfaceType === 'side';
  const x = (element.x - 0.5) * radius * 1.65;
  const y = isFront ? tier.y - 0.16 + (0.5 - element.y) * 0.55 : tier.y + 0.032;
  const z = isFront ? radius + 0.035 : (element.y - 0.5) * radius * 1.65;
  const rotation: [number, number, number] = isFront ? [0, 0, rotationRad] : [-Math.PI / 2, 0, rotationRad];

  return (
    <group position={[x, y, z]} rotation={rotation} renderOrder={14}>
      {element.kind === 'image' && element.imageDataUrl ? (
        <SurfaceImagePlane dataUrl={element.imageDataUrl} width={width} height={height} />
      ) : (
        <SurfaceSymbolPlane element={element} width={width} height={height} />
      )}
    </group>
  );
}

function SurfaceImagePlane({ dataUrl, width, height }: { dataUrl: string; width: number; height: number }) {
  const texture = useMemo(() => {
    const loaded = new THREE.TextureLoader().load(dataUrl);
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = 8;
    return loaded;
  }, [dataUrl]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function SurfaceSymbolPlane({ element, width, height }: { element: CakeCanvasElement; width: number; height: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,0)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawSurfaceElementTexture(ctx, element);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.anisotropy = 8;
    result.needsUpdate = true;
    return result;
  }, [element]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function drawSurfaceElementTexture(ctx: CanvasRenderingContext2D, element: CakeCanvasElement) {
  const size = 512;
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(61, 35, 20, 0.28)';
  ctx.fillStyle = element.color;

  if (element.kind === 'pattern') {
    drawSurfacePattern(ctx, element.patternId || 'polka-dots', element.color, size);
  } else if (element.kind === 'text') {
    ctx.font = 'bold 82px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(61, 35, 20, 0.5)';
    ctx.strokeText((element.text || '').slice(0, 48), 0, 8, size * 0.86);
    ctx.fillText((element.text || '').slice(0, 48), 0, 8, size * 0.86);
  } else {
    drawSurfaceDecoration(ctx, element.assetId || 'star', element.color, size);
  }
  ctx.restore();
}

function drawSurfacePattern(ctx: CanvasRenderingContext2D, patternId: string, color: string, size: number) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.92;
  if (patternId === 'stripes') {
    ctx.lineWidth = 32;
    for (let offset = -size; offset < size; offset += 92) {
      ctx.beginPath();
      ctx.moveTo(offset, size / 2);
      ctx.lineTo(offset + size, -size / 2);
      ctx.stroke();
    }
  } else if (patternId === 'waves') {
    ctx.lineWidth = 24;
    for (let y = -170; y <= 170; y += 86) {
      ctx.beginPath();
      for (let x = -230; x <= 230; x += 24) {
        const waveY = y + Math.sin(x / 34) * 20;
        if (x === -230) ctx.moveTo(x, waveY);
        else ctx.lineTo(x, waveY);
      }
      ctx.stroke();
    }
  } else {
    const isStars = patternId === 'stars';
    for (let y = -160; y <= 160; y += 105) {
      for (let x = -160; x <= 160; x += 105) {
        if (isStars) drawStarPath(ctx, x, y, 34, 16);
        else {
          ctx.beginPath();
          ctx.arc(x, y, patternId === 'confetti' ? 16 + ((x + y + 320) % 22) : 25, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
  }
}

function drawSurfaceDecoration(ctx: CanvasRenderingContext2D, assetId: string, color: string, size: number) {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(61, 35, 20, 0.34)';
  ctx.lineWidth = 12;
  if (assetId === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, 145);
    ctx.bezierCurveTo(-190, 20, -145, -150, 0, -58);
    ctx.bezierCurveTo(145, -150, 190, 20, 0, 145);
    ctx.fill();
    ctx.stroke();
  } else if (assetId === 'flower' || assetId === 'butterfly') {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(angle) * 92, Math.sin(angle) * 92, 50, 90, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
  } else if (assetId === 'vehicle' || assetId === 'train') {
    ctx.beginPath();
    ctx.roundRect(-160, -40, 320, 130, 30);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111827';
    [-95, 95].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, 105, 36, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (assetId === 'bird' || assetId === 'animal') {
    ctx.beginPath();
    ctx.ellipse(0, 25, 135, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(104, -46, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(125, -60, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (assetId === 'cloud') {
    [-92, 0, 92].forEach((x, index) => {
      ctx.beginPath();
      ctx.arc(x, index === 1 ? -34 : 8, index === 1 ? 82 : 68, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    drawStarPath(ctx, 0, 0, size * 0.34, size * 0.15);
    ctx.fill();
    ctx.stroke();
  }
}

function drawStarPath(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? outer : inner;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function TemplateCake({ template, color, accent }: { template: CakeTemplateSelection; color: string; accent: string }) {
  const [status, setStatus] = useState<'checking' | 'available' | 'missing'>('checking');

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setStatus('checking');
      fetch(template.modelPath, { method: 'HEAD' })
        .then((response) => {
          if (active) setStatus(response.ok ? 'available' : 'missing');
        })
        .catch(() => {
          if (active) setStatus('missing');
        });
    });
    return () => {
      active = false;
    };
  }, [template.modelPath]);

  if (status === 'available') {
    return (
      <group>
        <ModelErrorBoundary label={template.label}>
          <Suspense fallback={<TemplateFallbackCake templateId={template.id} color={color} accent={accent} />}>
            <TemplateGlbModel path={template.modelPath} template={template} color={color} accent={accent} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
    );
  }

  return (
    <group>
      <TemplateFallbackCake templateId={template.id} color={color} accent={accent} />
      {status === 'missing' && (
        <Html position={[0, 1.05, 0]} center distanceFactor={7}>
          <div className="cake-model-missing">Missing local GLB: {template.modelPath}</div>
        </Html>
      )}
    </group>
  );
}

function TemplateGlbModel({ path, template, color, accent }: { path: string; template: CakeTemplateSelection; color: string; accent: string }) {
  const { scene } = useGLTF(path);
  const isFish = template.id === 'fish' || template.id === 'cake-fish-koi-pond';
  const norm = template.normalization;

  const clone = useMemo(() => {
    const next = scene.clone(true);
    if (!isFish) {
      const box = new THREE.Box3().setFromObject(next);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const targetDim = norm?.targetDim || 1.9;
      const s = targetDim / maxDim;
      next.scale.set(s, s, s);

      const center = new THREE.Vector3();
      box.getCenter(center);
      const yOffset = norm?.yOffset !== undefined ? norm.yOffset : -0.35;
      next.position.x = -center.x * s;
      next.position.z = -center.z * s;
      next.position.y = -box.min.y * s + yOffset;

      if (norm?.rotation) {
        next.rotation.set(...norm.rotation);
      }
    }

    next.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = cloneMaterial(child.material);
        if (norm?.allowFrostingTint !== false) {
          applyTemplateMaterialOverrides(child, template, color, accent);
        }
      }
    });
    return next;
  }, [accent, color, isFish, norm, scene, template]);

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

  return <primitive object={clone} position={isFish ? [0, -0.05, 0] : [0, 0, 0]} scale={isFish ? 1.25 : 1} />;
}

function cloneMaterial(material: THREE.Material | THREE.Material[]): THREE.Material | THREE.Material[] {
  return Array.isArray(material) ? material.map((item) => item.clone()) : material.clone();
}

function getFishPartForMesh(meshName: string): CakeTemplatePartId | null {
  if (meshName === 'cake_Cake_0' || meshName === 'cake outline_Koi_0') return 'cakeBody';
  if (meshName === 'water_Koi_0' || meshName === 'water outline_Koi_0') return 'water';
  if (meshName === 'koi_Koi_0' || meshName === 'highlights_Koi_0') return 'koiFish';
  if (meshName === 'lilies_Koi_0' || meshName === 'petals_Koi_0') return 'lilies';
  if (meshName === 'seaweed_Koi_0') return 'seaweed';
  return null;
}

function applyTemplateMaterialOverrides(mesh: THREE.Mesh, template: CakeTemplateSelection, color: string, accent: string) {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const fishDefaults: Record<CakeTemplatePartId, string> = {
    cakeBody: color,
    water: '#38bdf8',
    koiFish: '#f97316',
    lilies: '#f9a8d4',
    seaweed: '#22c55e',
  };
  const isFish = template.id === 'fish' || template.id === 'cake-fish-koi-pond' || template.id === 'cake-fish-little-pond';
  const partId = isFish ? getFishPartForMesh(mesh.name) : null;

  materials.forEach((material) => {
    if (!(material instanceof THREE.MeshStandardMaterial)) return;
    if (partId) {
      const targetColor = template.partColors?.[partId] || fishDefaults[partId];
      applyTexturedTint(material, targetColor, partId === 'cakeBody' ? 0.32 : 0.42);
    } else if (!material.map) {
      material.color = new THREE.Color(color);
    } else if (!isFish) {
      applyTexturedTint(material, accent, 0.18);
    }
    material.needsUpdate = true;
  });
}

function applyTexturedTint(material: THREE.MeshStandardMaterial, color: string, strength: number) {
  const tint = new THREE.Color(color);
  material.color = tint;
  material.emissive = tint.clone().multiplyScalar(strength);
  material.emissiveIntensity = strength;
  material.roughness = Math.min(0.88, Math.max(0.28, material.roughness));
}

function TemplateFallbackCake({ templateId, color, accent }: { templateId: CakeTemplateId; color: string; accent: string }) {
  const material = getFrostingMaterial(color, 'smooth', 'sculpted');
  if (templateId === 'fish' || templateId === 'cake-fish-koi-pond' || templateId === 'cake-fish-little-pond') return renderFishCake(material, accent);
  if (templateId === 'shark') return renderSharkCake(material, accent);
  if (templateId === 'lion') return renderLionCake(material, accent);
  if (templateId === 'butterfly') return renderButterflyCake(material, accent);
  if (templateId === 'rabbit') return renderRabbitCake(material, accent);
  if (templateId === 'dinosaur') return renderDinosaurCake(material, accent);
  if (templateId === 'car' || templateId === 'cake-car-stylized-racer' || templateId === 'cake-car-retrowave-cruiser') return renderCarCake(material, accent);
  if (templateId === 'castle') return renderCastleCake(material, accent);
  if (templateId === 'football' || templateId === 'cake-football-sports-ball') return renderFootballCake(material, accent);

  return (
    <group position={[0, -0.05, 0]}>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 0.9, 0.5, 48]} />
        <meshStandardMaterial {...material} />
      </mesh>
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.55, 0.6, 0.4, 48]} />
        <meshStandardMaterial {...material} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial color={accent || '#ef4444'} roughness={0.2} />
      </mesh>
    </group>
  );
}

function renderFishCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.08, 0]}>
      <mesh scale={[1.25, 0.34, 0.68]} castShadow receiveShadow><sphereGeometry args={[0.72, 48, 24]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[-0.88, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.65, 0.36, 0.2]} castShadow><coneGeometry args={[0.65, 0.7, 4]} /><meshStandardMaterial color={accent} roughness={0.36} /></mesh>
      <mesh position={[0.12, 0.28, 0]} rotation={[0, 0, -0.15]} castShadow><coneGeometry args={[0.22, 0.46, 4]} /><meshStandardMaterial color={accent} roughness={0.36} /></mesh>
      <mesh position={[0.62, 0.1, 0.48]} castShadow><sphereGeometry args={[0.045, 16, 16]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[0.62, 0.1, -0.48]} castShadow><sphereGeometry args={[0.045, 16, 16]} /><meshStandardMaterial color="#111827" /></mesh>
    </group>
  );
}

function renderSharkCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.08, 0]}>
      <mesh scale={[1.35, 0.28, 0.48]} castShadow receiveShadow><sphereGeometry args={[0.72, 48, 20]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[0.9, 0.02, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.38, 0.22, 0.18]} castShadow><coneGeometry args={[0.5, 0.62, 24]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[-0.95, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.62, 0.3, 0.16]} castShadow><coneGeometry args={[0.5, 0.72, 4]} /><meshStandardMaterial color={accent} roughness={0.4} /></mesh>
      <mesh position={[0.04, 0.28, 0]} rotation={[0, 0, -0.18]} scale={[0.22, 0.46, 0.08]} castShadow><coneGeometry args={[0.32, 0.62, 3]} /><meshStandardMaterial color={accent} roughness={0.4} /></mesh>
      <mesh position={[0.56, 0.08, 0.36]} castShadow><sphereGeometry args={[0.035, 14, 14]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[0.56, 0.08, -0.36]} castShadow><sphereGeometry args={[0.035, 14, 14]} /><meshStandardMaterial color="#111827" /></mesh>
    </group>
  );
}

function renderLionCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.02, 0]}>
      <mesh scale={[1.0, 0.42, 0.78]} castShadow receiveShadow><sphereGeometry args={[0.72, 42, 24]} /><meshStandardMaterial {...material} /></mesh>
      {Array.from({ length: 16 }, (_, index) => {
        const angle = (index / 16) * Math.PI * 2;
        return <mesh key={index} position={[Math.cos(angle) * 0.72, 0.05 + Math.sin(angle) * 0.08, Math.sin(angle) * 0.48]} scale={[1, 0.75, 1]} castShadow><sphereGeometry args={[0.12, 14, 10]} /><meshStandardMaterial color={accent} roughness={0.58} /></mesh>;
      })}
      <mesh position={[0, 0.08, 0.58]} scale={[0.44, 0.22, 0.18]} castShadow><sphereGeometry args={[0.42, 24, 16]} /><meshStandardMaterial color="#fff7ed" roughness={0.42} /></mesh>
      {[-0.16, 0.16].map((x) => <mesh key={x} position={[x, 0.22, 0.73]} castShadow><sphereGeometry args={[0.045, 14, 14]} /><meshStandardMaterial color="#111827" /></mesh>)}
    </group>
  );
}

function renderButterflyCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.04, 0]}>
      <mesh scale={[0.18, 0.28, 1.0]} castShadow receiveShadow><sphereGeometry args={[0.56, 32, 18]} /><meshStandardMaterial color={accent} roughness={0.42} /></mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.48, 0.07, 0.34]} rotation={[0.25, 0, side * -0.35]} scale={[0.72, 0.18, 0.5]} castShadow receiveShadow><sphereGeometry args={[0.72, 32, 18]} /><meshStandardMaterial {...material} /></mesh>
          <mesh position={[side * 0.46, -0.08, -0.34]} rotation={[-0.2, 0, side * 0.28]} scale={[0.62, 0.16, 0.42]} castShadow receiveShadow><sphereGeometry args={[0.62, 32, 18]} /><meshStandardMaterial {...material} /></mesh>
        </group>
      ))}
    </group>
  );
}

function renderRabbitCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.08, 0]}>
      <mesh position={[0, -0.05, 0]} scale={[0.92, 0.42, 0.72]} castShadow receiveShadow><sphereGeometry args={[0.72, 40, 20]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[0.15, 0.45, 0]} scale={[0.58, 0.46, 0.48]} castShadow><sphereGeometry args={[0.46, 32, 18]} /><meshStandardMaterial {...material} /></mesh>
      {[-0.14, 0.14].map((x) => <mesh key={x} position={[x, 0.92, 0]} rotation={[0, 0, x < 0 ? -0.15 : 0.15]} scale={[0.18, 0.62, 0.14]} castShadow><sphereGeometry args={[0.34, 24, 16]} /><meshStandardMaterial {...material} /></mesh>)}
      <mesh position={[0.48, 0, 0]} castShadow><sphereGeometry args={[0.14, 18, 18]} /><meshStandardMaterial color={accent} roughness={0.45} /></mesh>
    </group>
  );
}

function renderDinosaurCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.12, 0]}>
      <mesh scale={[1.25, 0.38, 0.55]} castShadow receiveShadow><sphereGeometry args={[0.66, 40, 20]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[0.72, 0.36, 0]} rotation={[0, 0, -0.45]} scale={[0.32, 0.76, 0.3]} castShadow><sphereGeometry args={[0.48, 28, 18]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[0.95, 0.78, 0]} scale={[0.42, 0.26, 0.32]} castShadow><sphereGeometry args={[0.42, 24, 16]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[-0.9, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.3, 0.34, 0.24]} castShadow><coneGeometry args={[0.56, 0.9, 20]} /><meshStandardMaterial {...material} /></mesh>
      {Array.from({ length: 6 }, (_, index) => <mesh key={index} position={[-0.45 + index * 0.18, 0.38, 0]} rotation={[0, 0, Math.PI]} castShadow><coneGeometry args={[0.075, 0.18, 3]} /><meshStandardMaterial color={accent} roughness={0.38} /></mesh>)}
    </group>
  );
}

function renderCarCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.12, 0]}>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow><boxGeometry args={[1.55, 0.38, 0.72]} /><meshStandardMaterial {...material} /></mesh>
      <mesh position={[0.12, 0.38, 0]} castShadow><boxGeometry args={[0.72, 0.34, 0.58]} /><meshStandardMaterial {...material} /></mesh>
      {[-0.52, 0.52].flatMap((x) => [-0.42, 0.42].map((z) => <mesh key={`${x}-${z}`} position={[x, -0.16, z]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.17, 0.17, 0.09, 24]} /><meshStandardMaterial color="#111827" roughness={0.52} /></mesh>))}
      <mesh position={[0.36, 0.4, 0.31]} castShadow><boxGeometry args={[0.34, 0.18, 0.02]} /><meshStandardMaterial color={accent} roughness={0.18} /></mesh>
    </group>
  );
}

function renderCastleCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.12, 0]}>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow><boxGeometry args={[1.2, 0.48, 0.82]} /><meshStandardMaterial {...material} /></mesh>
      {[-0.56, 0.56].map((x) => <group key={x} position={[x, 0.14, 0]}><mesh castShadow><cylinderGeometry args={[0.18, 0.18, 0.72, 18]} /><meshStandardMaterial {...material} /></mesh><mesh position={[0, 0.48, 0]} castShadow><coneGeometry args={[0.24, 0.34, 18]} /><meshStandardMaterial color={accent} roughness={0.32} /></mesh></group>)}
      {[-0.36, -0.12, 0.12, 0.36].map((x) => <mesh key={x} position={[x, 0.42, 0.37]} castShadow><boxGeometry args={[0.12, 0.16, 0.12]} /><meshStandardMaterial color={accent} roughness={0.34} /></mesh>)}
    </group>
  );
}

function renderFootballCake(material: Record<string, unknown>, accent: string) {
  return (
    <group position={[0, -0.06, 0]} rotation={[0, 0.2, -0.2]}>
      <mesh scale={[1, 0.72, 1]} castShadow receiveShadow><sphereGeometry args={[0.74, 42, 24]} /><meshStandardMaterial {...material} /></mesh>
      {Array.from({ length: 6 }, (_, index) => {
        const angle = (index / 6) * Math.PI * 2;
        return <mesh key={index} position={[Math.cos(angle) * 0.55, 0.04, Math.sin(angle) * 0.55]} rotation={[0, -angle, 0]} castShadow><boxGeometry args={[0.22, 0.018, 0.05]} /><meshStandardMaterial color={accent} roughness={0.28} /></mesh>;
      })}
    </group>
  );
}

function Text({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  fontSize = 0.08,
  color = '#ffffff',
}: {
  children?: ReactNode;
  position?: [number, number, number];
  rotation?: [number, number, number];
  fontSize?: number;
  color?: string;
  [key: string]: unknown;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <boxGeometry args={[fontSize * 1.8, fontSize * 0.48, fontSize * 0.1]} />
        <meshStandardMaterial color={color} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, fontSize * 0.07]} castShadow>
        <sphereGeometry args={[fontSize * 0.22, 10, 10]} />
        <meshStandardMaterial color="#fff7ed" roughness={0.24} />
      </mesh>
    </group>
  );
}

function LegacyCake3D({
  color,
  tiers,
  shape,
  tierHeight = 0.55,
  tierTaper = 0.22,
  sizeScale = 1,
  frostingStyle = 'smooth',
  frostingTexture = 'smooth',
  ombreColor = '#f9a8d4',
  filling = 'vanilla',
  borderStyle = 'plain',
  accentColor = '#ffffff',
  decoration = 'none',
  decorationColor = '#dc2626',
  topper = 'none',
  topperNumber = 1,
  message = '',
  messageFont = 'cursive',
  messageColor = '#ffffff',
  cakeStand = 'silver',
  isRotating = true,
}: Cake3DProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current && isRotating) {
      groupRef.current.rotation.y = state.clock.getElapsedTime() * 0.35;
    }
  });

  const fillingColor = FILLINGS.find((f) => f.id === filling)?.color ?? '#fef3c7';
  const dripColor = '#3d2314';
  const standMaterial = {
    silver: { color: '#e5e7eb', roughness: 0.08, metalness: 0.95 },
    marble: { color: '#f8f7f3', roughness: 0.28, metalness: 0.08 },
    wood: { color: '#8b5e3c', roughness: 0.72, metalness: 0 },
  }[cakeStand];

  const getShapeGeometry = (radius: number, height: number) => {
    if (shape === 'square') {
      return <boxGeometry args={[radius * 2, height, radius * 2]} />;
    }
    if (shape === 'hexagon') {
      return <cylinderGeometry args={[radius, radius, height, 6]} />;
    }
    if (shape === 'oval') {
      return <cylinderGeometry args={[radius, radius, height, 56]} />;
    }
    if (shape === 'heart') {
      return <cylinderGeometry args={[radius, radius, height, 56]} />;
    }
    return <cylinderGeometry args={[radius, radius, height, 56]} />;
  };

  const rendered: ReactNode[] = [];
  const baseRadius = 0.85 * sizeScale;

  for (let i = 0; i < tiers; i++) {
    const scale = 1 - i * tierTaper;
    const yPos = i * tierHeight + tierHeight / 2 - (tiers * tierHeight) / 2;
    const tierRadius = baseRadius * scale;
    const activeHeight = tierHeight - 0.04;
    const topY = yPos + activeHeight / 2;
    const bottomY = yPos - activeHeight / 2;

    if (i > 0) {
      rendered.push(
        <mesh key={`filling-${i}`} position={[0, yPos - tierHeight / 2, 0]}>
          {shape === 'square' ? (
            <boxGeometry args={[tierRadius * 2 + 0.02, 0.03, tierRadius * 2 + 0.02]} />
          ) : shape === 'hexagon' ? (
            <cylinderGeometry args={[tierRadius + 0.01, tierRadius + 0.01, 0.03, 6]} />
          ) : shape === 'oval' ? (
            <cylinderGeometry args={[(tierRadius + 0.01) * 1.18, (tierRadius + 0.01) * 0.78, 0.03, 56]} />
          ) : shape === 'heart' ? (
            <extrudeGeometry
              args={[createHeartShape(tierRadius + 0.01), { depth: 0.03, bevelEnabled: false }]}
              onUpdate={(geometry) => {
                geometry.center();
                geometry.rotateX(Math.PI / 2);
              }}
            />
          ) : (
            <cylinderGeometry args={[tierRadius + 0.01, tierRadius + 0.01, 0.03, 56]} />
          )}
          <meshStandardMaterial color={fillingColor} roughness={0.4} />
        </mesh>
      );
    }

    rendered.push(
      <group key={`tier-${i}`}>
        {frostingTexture === 'ombre'
          ? renderOmbreTier(shape, tierRadius, activeHeight, yPos, ombreColor, color)
          : frostingTexture === 'naked'
            ? renderNakedTier(shape, tierRadius, activeHeight, yPos, fillingColor, color)
            : (
              <mesh position={[0, yPos, 0]} scale={getShapeScale(shape)} rotation={[0, shape === 'hexagon' ? Math.PI / 6 : 0, 0]} castShadow receiveShadow>
                {getShapeGeometry(tierRadius, activeHeight)}
                <meshStandardMaterial
                  {...getFrostingMaterial(color, frostingTexture, frostingStyle)}
                  flatShading={frostingTexture === 'rustic' || shape === 'square'}
                />
              </mesh>
            )}

        <mesh position={[0, bottomY + 0.01, 0]} scale={getShapeScale(shape)}>
          {shape === 'square' ? (
            <boxGeometry args={[tierRadius * 2 + 0.03, 0.04, tierRadius * 2 + 0.03]} />
          ) : shape === 'hexagon' ? (
            <cylinderGeometry args={[tierRadius + 0.015, tierRadius + 0.015, 0.04, 6]} />
          ) : shape === 'oval' ? (
            <cylinderGeometry args={[(tierRadius + 0.015) * 1.18, (tierRadius + 0.015) * 0.78, 0.04, 56]} />
          ) : shape === 'heart' ? (
            <extrudeGeometry
              args={[createHeartShape(tierRadius + 0.015), { depth: 0.04, bevelEnabled: false }]}
              onUpdate={(geometry) => {
                geometry.center();
                geometry.rotateX(Math.PI / 2);
              }}
            />
          ) : (
            <torusGeometry args={[tierRadius, 0.035, 8, 36]} />
          )}
          <meshStandardMaterial color={accentColor} roughness={0.15} />
        </mesh>

        {borderStyle === 'pearl' && renderPearlBorder(shape, tierRadius, bottomY + 0.03)}
        {borderStyle === 'ribbon' && renderRibbonBorder(shape, tierRadius, bottomY + 0.02, accentColor)}

        {frostingStyle === 'rosette' && renderRosettes(shape, tierRadius, topY, color)}
        {frostingStyle === 'sculpted' && renderSculptedRidges(shape, tierRadius, yPos, activeHeight, accentColor)}
        {frostingStyle === 'drip' && i === tiers - 1 && renderDrip(shape, tierRadius, topY, bottomY, dripColor)}
        {renderSurfaceFinish(frostingTexture, shape, tierRadius, topY, color, ombreColor)}

        {decoration !== 'none' && i === tiers - 1 &&
          renderDecoration(decoration, shape, tierRadius, topY, decorationColor)}
      </group>
    );
  }

  const topTierScale = 1 - (tiers - 1) * tierTaper;
  const topRadius = baseRadius * topTierScale;
  const topTierY = (tiers - 1) * tierHeight + tierHeight / 2 - (tiers * tierHeight) / 2 + (tierHeight - 0.04) / 2;

  if (message.trim()) {
    rendered.push(renderMessagePlaque(topTierY, topRadius, sizeScale, messageColor, message, messageFont));
  }

  if (topper === 'candles' || topper === 'spark-candles') {
    rendered.push(...renderCandles(topTierY + 0.08, topRadius * 0.4, topper === 'spark-candles'));
  }

  if (topper === 'figurine') {
    rendered.push(
      <group key="figurine" position={[0, topTierY + 0.2, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.06 * sizeScale, 16, 16]} />
          <meshStandardMaterial color="#f472b6" roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.1 * sizeScale, 0]} castShadow>
          <cylinderGeometry args={[0.04 * sizeScale, 0.05 * sizeScale, 0.14 * sizeScale, 12]} />
          <meshStandardMaterial color={accentColor} />
        </mesh>
      </group>
    );
  }

  if (topper === 'heart') {
    rendered.push(renderHeartTopper(topTierY, sizeScale, accentColor));
  }

  if (topper === 'star') {
    rendered.push(renderStarTopper(topTierY, sizeScale, accentColor));
  }

  if (topper === 'grad-cap') {
    rendered.push(renderGraduationCap(topTierY, sizeScale));
  }

  if (topper === 'number') {
    rendered.push(renderNumberTopper(topTierY, sizeScale, accentColor, topperNumber));
  }

  if (topper === 'photo') {
    rendered.push(
      <group key="photo-topper" position={[0, topTierY + 0.22 * sizeScale, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.34 * sizeScale, 0.24 * sizeScale, 0.018 * sizeScale]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.22} />
        </mesh>
        <mesh position={[0, 0, 0.012 * sizeScale]}>
          <boxGeometry args={[0.26 * sizeScale, 0.16 * sizeScale, 0.006 * sizeScale]} />
          <meshStandardMaterial color={decorationColor} roughness={0.28} />
        </mesh>
      </group>
    );
  }

  if (topper === 'custom') {
    rendered.push(renderCustomTopper(topTierY, sizeScale, accentColor));
  }

  return (
    <group ref={groupRef} position={[0, 0, 0]} scale={0.92}>
      <mesh position={[0, -0.65, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.2 * sizeScale, 1.25 * sizeScale, 0.08, 48]} />
        <meshStandardMaterial {...standMaterial} />
      </mesh>
      <mesh position={[0, -0.9, 0]} castShadow>
        <cylinderGeometry args={[0.25 * sizeScale, 0.45 * sizeScale, 0.45, 32]} />
        <meshStandardMaterial {...standMaterial} />
      </mesh>
      {cakeStand === 'marble' && (
        <mesh position={[0, -0.605, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.78 * sizeScale, 0.008, 5, 64]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
        </mesh>
      )}
      {rendered}
    </group>
  );
}

function getFrostingMaterial(color: string, texture: FrostingTexture, style: FrostingStyle) {
  const base = { color, roughness: style === 'smooth' ? 0.28 : 0.48, metalness: 0.03 };
  if (texture === 'rustic') return { ...base, roughness: 0.9 };
  if (texture === 'velvet') return { ...base, roughness: 0.96, metalness: 0 };
  if (texture === 'mirror-glaze') return { ...base, roughness: 0.08, metalness: 0.12 };
  if (texture === 'pearl') return { ...base, roughness: 0.18, metalness: 0.18, emissive: '#fff7ed', emissiveIntensity: 0.05 };
  if (texture === 'gold-leaf') return { color, roughness: 0.24, metalness: 0.08 };
  if (texture === 'silver-leaf') return { color, roughness: 0.22, metalness: 0.1 };
  if (texture === 'galaxy') return { color: '#1e1b4b', roughness: 0.18, metalness: 0.16, emissive: '#0f172a', emissiveIntensity: 0.12 };
  return base;
}

function getShapeScale(shape: string): [number, number, number] {
  const norm = normalizeShapeId(shape);
  if (norm === 'shape-oval') return [1.28, 1, 0.78];
  if (norm === 'shape-rectangle') return [1.35, 1, 0.9];
  if (norm === 'shape-heart') return [1.05, 1, 0.92];
  return [1, 1, 1];
}

function createHeartShape(radius: number) {
  const shape = new THREE.Shape();
  const scale = radius * 0.85;
  shape.moveTo(0, -0.52 * scale);
  shape.bezierCurveTo(-1.15 * scale, -1.1 * scale, -1.35 * scale, 0.45 * scale, -0.48 * scale, 0.62 * scale);
  shape.bezierCurveTo(-0.18 * scale, 0.68 * scale, 0, 0.48 * scale, 0, 0.28 * scale);
  shape.bezierCurveTo(0, 0.48 * scale, 0.18 * scale, 0.68 * scale, 0.48 * scale, 0.62 * scale);
  shape.bezierCurveTo(1.35 * scale, 0.45 * scale, 1.15 * scale, -1.1 * scale, 0, -0.52 * scale);
  return shape;
}

function renderSurfaceFinish(texture: FrostingTexture, _shape: CakeShape, radius: number, topY: number, color: string, accent: string) {
  if (!['marble', 'watercolor', 'galaxy', 'gold-leaf', 'silver-leaf', 'pearl', 'velvet', 'mirror-glaze'].includes(texture)) return null;
  const count = texture === 'galaxy' ? 34 : texture.includes('leaf') ? 18 : 12;
  const metallicColor = texture === 'gold-leaf' ? '#facc15' : texture === 'silver-leaf' ? '#e5e7eb' : accent;
  return (
    <group>
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2;
        const ring = 0.25 + (index % 5) * 0.13;
        const x = Math.cos(angle) * radius * ring;
        const z = Math.sin(angle) * radius * ring;
        const size = texture === 'galaxy' ? 0.012 + (index % 3) * 0.006 : 0.018 + (index % 4) * 0.006;
        const itemColor = texture === 'galaxy' ? ['#f8fafc', '#c084fc', '#60a5fa', '#facc15'][index % 4] : metallicColor;
        return (
          <mesh key={`${texture}-${index}`} position={[x, topY + 0.038 + (index % 2) * 0.01, z]} rotation={[0.2, angle, 0.4]} castShadow>
            {texture === 'marble' || texture === 'watercolor' ? (
              <sphereGeometry args={[size * 1.4, 8, 8]} />
            ) : (
              <boxGeometry args={[size * 2.2, size * 0.35, size * 1.2]} />
            )}
            <meshStandardMaterial
              color={itemColor}
              roughness={texture.includes('leaf') || texture === 'mirror-glaze' ? 0.12 : 0.32}
              metalness={texture.includes('leaf') ? 0.82 : texture === 'galaxy' ? 0.25 : 0.05}
              emissive={texture === 'galaxy' ? itemColor : color}
              emissiveIntensity={texture === 'galaxy' ? 0.35 : 0}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function renderOmbreTier(
  shape: CakeShape,
  radius: number,
  height: number,
  y: number,
  lowerColor: string,
  upperColor: string,
) {
  const segments = 4;
  const segmentHeight = height / segments;
  const start = new THREE.Color(lowerColor);
  const end = new THREE.Color(upperColor);

  return (
    <group>
      {Array.from({ length: segments }, (_, index) => {
        const blend = index / (segments - 1);
        const segmentColor = start.clone().lerp(end, blend).getStyle();
        const segmentY = y - height / 2 + segmentHeight / 2 + index * segmentHeight;
        return (
          <mesh key={`ombre-${index}`} position={[0, segmentY, 0]} castShadow receiveShadow>
            {shape === 'square'
              ? <boxGeometry args={[radius * 2, segmentHeight + 0.006, radius * 2]} />
              : <cylinderGeometry args={[radius, radius, segmentHeight + 0.006, 48]} />}
            <meshStandardMaterial color={segmentColor} roughness={0.32} />
          </mesh>
        );
      })}
    </group>
  );
}

function renderNakedTier(
  shape: CakeShape,
  radius: number,
  height: number,
  y: number,
  spongeColor: string,
  frostingColor: string,
) {
  const segments = 7;
  const segmentHeight = height / segments;
  return (
    <group>
      {Array.from({ length: segments }, (_, index) => {
        const isFrosting = index % 2 === 1;
        const inset = isFrosting ? 0 : 0.018;
        const segmentY = y - height / 2 + segmentHeight / 2 + index * segmentHeight;
        return (
          <mesh key={`naked-${index}`} position={[0, segmentY, 0]} castShadow receiveShadow>
            {shape === 'square'
              ? <boxGeometry args={[(radius - inset) * 2, segmentHeight + 0.005, (radius - inset) * 2]} />
              : <cylinderGeometry args={[radius - inset, radius - inset, segmentHeight + 0.005, 48]} />}
            <meshStandardMaterial color={isFrosting ? frostingColor : spongeColor} roughness={isFrosting ? 0.4 : 0.76} />
          </mesh>
        );
      })}
    </group>
  );
}

function renderHeartTopper(topY: number, scale: number, color: string) {
  return (
    <group key="heart-topper" position={[0, topY + 0.2 * scale, 0]}>
      <mesh position={[-0.045 * scale, 0.035 * scale, 0]} castShadow>
        <sphereGeometry args={[0.075 * scale, 18, 18]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
      <mesh position={[0.045 * scale, 0.035 * scale, 0]} castShadow>
        <sphereGeometry args={[0.075 * scale, 18, 18]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
      <mesh position={[0, -0.04 * scale, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
        <boxGeometry args={[0.12 * scale, 0.12 * scale, 0.08 * scale]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
    </group>
  );
}

function createStarShape() {
  const star = new THREE.Shape();
  const points = 10;
  for (let index = 0; index < points; index++) {
    const angle = Math.PI / 2 + (index * Math.PI) / 5;
    const radius = index % 2 === 0 ? 0.14 : 0.06;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  return star;
}

function renderStarTopper(topY: number, scale: number, color: string) {
  return (
    <group key="star-topper" position={[0, topY + 0.2 * scale, 0]} scale={scale}>
      <mesh castShadow>
        <extrudeGeometry args={[createStarShape(), { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }]} />
        <meshStandardMaterial color={color} metalness={0.35} roughness={0.22} />
      </mesh>
    </group>
  );
}

function renderGraduationCap(topY: number, scale: number) {
  return (
    <group key="grad-cap" position={[0, topY + 0.15 * scale, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.08 * scale, 0.095 * scale, 0.1 * scale, 24]} />
        <meshStandardMaterial color="#171717" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.07 * scale, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <boxGeometry args={[0.26 * scale, 0.025 * scale, 0.26 * scale]} />
        <meshStandardMaterial color="#111827" roughness={0.45} />
      </mesh>
      <mesh position={[0.12 * scale, 0.01 * scale, 0.02]} rotation={[0, 0, -0.25]}>
        <cylinderGeometry args={[0.008, 0.008, 0.19 * scale, 8]} />
        <meshStandardMaterial color="#d4a03a" metalness={0.4} />
      </mesh>
    </group>
  );
}

function renderPearlBorder(shape: CakeShape, radius: number, y: number) {
  const pearls = [];
  const count = shape === 'square' ? 12 : 16;
  for (let j = 0; j < count; j++) {
    const angle = (j / count) * Math.PI * 2;
    const x = Math.cos(angle) * (radius - 0.02);
    const z = Math.sin(angle) * (radius - 0.02);
    pearls.push(
      <mesh key={`pearl-${j}`} position={[x, y, z]} castShadow>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#fffaf0" roughness={0.1} metalness={0.3} />
      </mesh>
    );
  }
  return <group>{pearls}</group>;
}

function renderRibbonBorder(shape: CakeShape, radius: number, y: number, accent: string) {
  if (shape === 'square') {
    return (
      <mesh position={[0, y, 0]}>
        <boxGeometry args={[radius * 2 + 0.06, 0.06, radius * 2 + 0.06]} />
        <meshStandardMaterial color={accent} roughness={0.2} />
      </mesh>
    );
  }
  return (
    <mesh position={[0, y, 0]}>
      <torusGeometry args={[radius + 0.02, 0.025, 8, 48]} />
      <meshStandardMaterial color={accent} roughness={0.2} />
    </mesh>
  );
}

function renderRosettes(_shape: CakeShape, radius: number, topY: number, color: string) {
  const rosettes = [];
  const count = 10;
  const dist = radius - 0.08;
  for (let j = 0; j < count; j++) {
    const angle = (j / count) * Math.PI * 2;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    rosettes.push(
      <mesh key={`rose-${j}`} position={[x, topY + 0.03, z]} castShadow>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshStandardMaterial color={color} roughness={0.35} />
      </mesh>
    );
  }
  return <group>{rosettes}</group>;
}

function renderSculptedRidges(_shape: CakeShape, radius: number, y: number, height: number, accent: string) {
  const ridges = [];
  const count = 18;
  for (let j = 0; j < count; j++) {
    const angle = (j / count) * Math.PI * 2;
    const x = Math.cos(angle) * (radius + 0.012);
    const z = Math.sin(angle) * (radius + 0.012);
    ridges.push(
      <mesh key={`ridge-${j}`} position={[x, y, z]} rotation={[0, -angle, 0]} castShadow>
        <boxGeometry args={[0.015, height * 0.9, 0.028]} />
        <meshStandardMaterial color={accent} roughness={0.42} />
      </mesh>
    );
  }
  return <group>{ridges}</group>;
}

function renderDrip(
  _shape: CakeShape,
  radius: number,
  topY: number,
  _bottomY: number,
  dripColor: string
) {
  const drips = [];
  const count = 8;
  for (let j = 0; j < count; j++) {
    const angle = (j / count) * Math.PI * 2 + 0.2;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const dripLen = 0.15 + (j % 3) * 0.06;
    drips.push(
      <mesh key={`drip-${j}`} position={[x, topY - dripLen / 2, z]} castShadow>
        <capsuleGeometry args={[0.035, dripLen, 4, 8]} />
        <meshStandardMaterial color={dripColor} roughness={0.2} />
      </mesh>
    );
  }
  return <group>{drips}</group>;
}

function CakeMessageTexture({
  text,
  font,
  color,
  width,
  scale,
}: {
  text: string;
  font: MessageFont;
  color: string;
  width: number;
  scale: number;
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const family = font === 'serif' ? 'Georgia, serif' : font === 'sans' ? 'Arial, sans-serif' : '"Brush Script MT", "Segoe Script", cursive';
      const displayText = font === 'sans' ? text.toUpperCase() : text;
      let fontSize = 112;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      do {
        ctx.font = `${font === 'cursive' ? 'italic ' : ''}${fontSize}px ${family}`;
        fontSize -= 4;
      } while (ctx.measureText(displayText).width > canvas.width * 0.82 && fontSize > 42);

      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(61, 35, 20, 0.72)';
      ctx.fillStyle = color;
      ctx.strokeText(displayText, canvas.width / 2, canvas.height / 2 + 4);
      ctx.fillText(displayText, canvas.width / 2, canvas.height / 2 + 4);
    }

    const result = new THREE.CanvasTexture(canvas);
    result.anisotropy = 8;
    result.needsUpdate = true;
    return result;
  }, [color, font, text]);

  return (
    <mesh position={[0, 0.019 * scale, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
      <planeGeometry args={[width * 0.92, 0.16 * scale]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

function renderMessagePlaque(topY: number, radius: number, scale: number, color: string, text: string, font: MessageFont) {
  const width = Math.min(radius * 1.18, 0.72 * scale);

  return (
    <group key="message-plaque" position={[0, topY + 0.09 * scale, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <boxGeometry args={[width, 0.014 * scale, 0.08 * scale]} />
        <meshStandardMaterial color="#fff7ed" roughness={0.26} />
      </mesh>
      {[-0.22, -0.08, 0.08, 0.22].map((offset, index) => (
        <mesh key={index} position={[offset * width, 0.013 * scale, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <boxGeometry args={[width * 0.14, 0.008 * scale, 0.014 * scale]} />
          <meshStandardMaterial color={color} roughness={0.32} />
        </mesh>
      ))}
      <CakeMessageTexture text={text.slice(0, 24)} font={font} color={color} width={width} scale={scale} />
    </group>
  );
}

function renderNumberTopper(topY: number, scale: number, color: string, topperNumber: number) {
  const beadCount = Math.min(9, Math.max(1, topperNumber));

  return (
    <group key="number-topper" position={[0, topY + 0.22 * scale, 0]}>
      <mesh position={[-0.09 * scale, -0.08 * scale, 0]} castShadow>
        <cylinderGeometry args={[0.008 * scale, 0.008 * scale, 0.24 * scale, 8]} />
        <meshStandardMaterial color="#3d2314" roughness={0.35} />
      </mesh>
      <mesh position={[0.09 * scale, -0.08 * scale, 0]} castShadow>
        <cylinderGeometry args={[0.008 * scale, 0.008 * scale, 0.24 * scale, 8]} />
        <meshStandardMaterial color="#3d2314" roughness={0.35} />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[0.27 * scale, 0.19 * scale, 0.022 * scale]} />
        <meshStandardMaterial color="#fff7ed" roughness={0.22} />
      </mesh>
      {Array.from({ length: beadCount }).map((_, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        return (
          <mesh key={index} position={[(col - 1) * 0.065 * scale, (0.045 - row * 0.055) * scale, 0.016 * scale]} castShadow>
            <sphereGeometry args={[0.018 * scale, 10, 10]} />
            <meshStandardMaterial color={color} roughness={0.22} />
          </mesh>
        );
      })}
    </group>
  );
}

function renderCustomTopper(topY: number, scale: number, color: string) {
  return (
    <group key="custom-topper" position={[0, topY + 0.25 * scale, 0]}>
      <mesh position={[-0.12 * scale, -0.1 * scale, 0]} castShadow>
        <cylinderGeometry args={[0.008 * scale, 0.008 * scale, 0.24 * scale, 8]} />
        <meshStandardMaterial color="#3d2314" roughness={0.35} />
      </mesh>
      <mesh position={[0.12 * scale, -0.1 * scale, 0]} castShadow>
        <cylinderGeometry args={[0.008 * scale, 0.008 * scale, 0.24 * scale, 8]} />
        <meshStandardMaterial color="#3d2314" roughness={0.35} />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[0.36 * scale, 0.11 * scale, 0.022 * scale]} />
        <meshStandardMaterial color="#fff7ed" roughness={0.18} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0, 0.018 * scale]} castShadow>
        <sphereGeometry args={[0.035 * scale, 16, 16]} />
        <meshStandardMaterial color={color} roughness={0.24} />
      </mesh>
      <mesh position={[-0.095 * scale, 0, 0.016 * scale]} castShadow>
        <boxGeometry args={[0.07 * scale, 0.018 * scale, 0.01 * scale]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
      <mesh position={[0.095 * scale, 0, 0.016 * scale]} castShadow>
        <boxGeometry args={[0.07 * scale, 0.018 * scale, 0.01 * scale]} />
        <meshStandardMaterial color={color} roughness={0.28} />
      </mesh>
    </group>
  );
}

function GlbDecorationModel({ modelPath, color }: { modelPath: string; color?: string }) {
  const { scene } = useGLTF(modelPath);

  const clone = useMemo(() => {
    const next = scene.clone(true);
    const box = new THREE.Box3().setFromObject(next);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetDim = 0.38;
    const s = targetDim / maxDim;
    next.scale.set(s, s, s);

    const center = new THREE.Vector3();
    box.getCenter(center);
    next.position.x = -center.x * s;
    next.position.z = -center.z * s;
    next.position.y = -box.min.y * s;

    next.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material = cloneMaterial(child.material);
          if (color && !Array.isArray(child.material) && child.material instanceof THREE.MeshStandardMaterial && !child.material.map) {
            child.material.color = new THREE.Color(color);
          }
        }
      }
    });

    return next;
  }, [color, scene]);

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

function renderDecorationAsset(assetId: string, color: string) {
  const modelPath = getDecorationModelPath(assetId);
  if (modelPath) {
    return (
      <ModelErrorBoundary label={assetId}>
        <Suspense
          fallback={
            <mesh castShadow>
              <sphereGeometry args={[0.045, 12, 12]} />
              <meshStandardMaterial color={color} roughness={0.3} />
            </mesh>
          }
        >
          <GlbDecorationModel modelPath={modelPath} color={color} />
        </Suspense>
      </ModelErrorBoundary>
    );
  }
  if (assetId === 'bird') {
    return (
      <group>
        <mesh castShadow><sphereGeometry args={[0.055, 16, 16]} /><meshStandardMaterial color={color} roughness={0.34} /></mesh>
        <mesh position={[0.065, 0.02, 0]} castShadow><coneGeometry args={[0.025, 0.05, 12]} /><meshStandardMaterial color="#fbbf24" roughness={0.3} /></mesh>
        <mesh position={[-0.03, 0.025, 0.055]} rotation={[0.4, 0, 0.8]} castShadow><boxGeometry args={[0.085, 0.012, 0.035]} /><meshStandardMaterial color={color} roughness={0.34} /></mesh>
        <mesh position={[-0.03, 0.025, -0.055]} rotation={[-0.4, 0, 0.8]} castShadow><boxGeometry args={[0.085, 0.012, 0.035]} /><meshStandardMaterial color={color} roughness={0.34} /></mesh>
      </group>
    );
  }
  if (assetId === 'animal') {
    return (
      <group>
        <mesh position={[0, 0.04, 0]} castShadow><sphereGeometry args={[0.07, 16, 16]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
        <mesh position={[0, 0.13, 0]} castShadow><sphereGeometry args={[0.05, 16, 16]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
        {[-0.032, 0.032].map((x) => <mesh key={x} position={[x, 0.18, 0]} castShadow><sphereGeometry args={[0.02, 10, 10]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>)}
        <mesh position={[0, 0.13, 0.045]}><sphereGeometry args={[0.015, 10, 10]} /><meshStandardMaterial color="#111827" /></mesh>
      </group>
    );
  }
  if (assetId === 'flower') {
    return (
      <group>
        {Array.from({ length: 6 }, (_, index) => {
          const angle = (index / 6) * Math.PI * 2;
          return <mesh key={index} position={[Math.cos(angle) * 0.045, 0.02, Math.sin(angle) * 0.045]} castShadow><sphereGeometry args={[0.028, 10, 10]} /><meshStandardMaterial color={color} roughness={0.32} /></mesh>;
        })}
        <mesh position={[0, 0.026, 0]} castShadow><sphereGeometry args={[0.025, 10, 10]} /><meshStandardMaterial color="#fef08a" roughness={0.3} /></mesh>
      </group>
    );
  }
  if (assetId === 'butterfly') {
    return (
      <group>
        <mesh castShadow><cylinderGeometry args={[0.008, 0.008, 0.12, 8]} /><meshStandardMaterial color="#3d2314" /></mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.035, 0.02, 0]} rotation={[0, 0, side * 0.42]} castShadow><sphereGeometry args={[0.04, 12, 12]} /><meshStandardMaterial color={color} roughness={0.25} /></mesh>)}
      </group>
    );
  }
  if (assetId === 'star') return <mesh castShadow><extrudeGeometry args={[createStarShape(), { depth: 0.035, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 }]} /><meshStandardMaterial color={color} roughness={0.24} metalness={0.15} /></mesh>;
  if (assetId === 'heart') return renderHeartTopper(-0.2, 0.7, color);
  if (assetId === 'balloon') {
    return (
      <group>
        <mesh position={[0, 0.08, 0]} castShadow><sphereGeometry args={[0.06, 18, 18]} /><meshStandardMaterial color={color} roughness={0.18} /></mesh>
        <mesh position={[0, 0.005, 0]} castShadow><cylinderGeometry args={[0.004, 0.004, 0.13, 6]} /><meshStandardMaterial color="#64748b" /></mesh>
      </group>
    );
  }
  if (assetId === 'vehicle') {
    return (
      <group>
        <mesh position={[0, 0.04, 0]} castShadow><boxGeometry args={[0.16, 0.06, 0.08]} /><meshStandardMaterial color={color} roughness={0.32} /></mesh>
        <mesh position={[0.025, 0.09, 0]} castShadow><boxGeometry args={[0.08, 0.045, 0.07]} /><meshStandardMaterial color={color} roughness={0.32} /></mesh>
        {[-0.05, 0.05].flatMap((x) => [-0.045, 0.045].map((z) => <mesh key={`${x}-${z}`} position={[x, 0, z]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.018, 0.018, 0.014, 12]} /><meshStandardMaterial color="#111827" /></mesh>))}
      </group>
    );
  }
  if (assetId === 'rocket') {
    return (
      <group rotation={[0, 0, -0.4]}>
        <mesh castShadow><cylinderGeometry args={[0.035, 0.045, 0.16, 18]} /><meshStandardMaterial color={color} roughness={0.22} /></mesh>
        <mesh position={[0, 0.105, 0]} castShadow><coneGeometry args={[0.04, 0.07, 18]} /><meshStandardMaterial color="#ef4444" roughness={0.2} /></mesh>
        <mesh position={[0, -0.1, 0]} castShadow><coneGeometry args={[0.045, 0.05, 18]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.25} /></mesh>
      </group>
    );
  }
  if (assetId === 'train') {
    return (
      <group>
        <mesh position={[0, 0.045, 0]} castShadow><boxGeometry args={[0.16, 0.08, 0.08]} /><meshStandardMaterial color={color} roughness={0.36} /></mesh>
        <mesh position={[0.07, 0.105, 0]} castShadow><cylinderGeometry args={[0.018, 0.018, 0.05, 12]} /><meshStandardMaterial color="#111827" /></mesh>
        {[-0.045, 0.045].map((x) => <mesh key={x} position={[x, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.02, 0.02, 0.014, 12]} /><meshStandardMaterial color="#111827" /></mesh>)}
      </group>
    );
  }
  if (assetId === 'cloud') {
    return (
      <group>
        {[-0.045, 0, 0.045].map((x, index) => <mesh key={x} position={[x, 0.025 + index * 0.01, 0]} castShadow><sphereGeometry args={[0.045, 14, 14]} /><meshStandardMaterial color={color} roughness={0.65} /></mesh>)}
      </group>
    );
  }
  if (assetId === 'number') return renderNumberTopper(-0.12, 0.65, color, 5);
  return <mesh castShadow><sphereGeometry args={[0.055, 16, 16]} /><meshStandardMaterial color={color} roughness={0.34} /></mesh>;
}

function renderDecoration(
  type: DecorationType,
  _shape: CakeShape,
  radius: number,
  topY: number,
  decoColor: string
) {
  const items = [];
  const count = type === 'sprinkles' ? 24 : 8;
  const dist = radius - (type === 'flowers' ? 0.2 : 0.12);

  for (let j = 0; j < count; j++) {
    const angle = (j / count) * Math.PI * 2;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const y = topY + (type === 'sprinkles' ? 0.02 + (j % 3) * 0.01 : 0.04);

    if (type === 'cherries') {
      items.push(
        <group key={j} position={[x, y, z]}>
          <mesh castShadow>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshStandardMaterial color={decoColor} roughness={0.1} />
          </mesh>
          <mesh position={[0.015, 0.06, 0]} rotation={[0, 0, 0.25]}>
            <cylinderGeometry args={[0.004, 0.004, 0.08, 6]} />
            <meshStandardMaterial color="#4b5563" />
          </mesh>
        </group>
      );
    } else if (type === 'flowers' || type === 'orchids') {
      items.push(
        <group key={j} position={[x, y, z]}>
          <mesh castShadow>
            <sphereGeometry args={[type === 'orchids' ? 0.068 : 0.055, 10, 10]} />
            <meshStandardMaterial color={decoColor} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshStandardMaterial color="#fef08a" roughness={0.4} />
          </mesh>
        </group>
      );
    } else if (type === 'leaves') {
      items.push(
        <mesh key={j} position={[x, y, z]} rotation={[0.35, angle, 0.2]} castShadow>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshStandardMaterial color="#4a7c59" roughness={0.62} />
        </mesh>
      );
    } else if (['pearls', 'gold-balls', 'silver-balls'].includes(type)) {
      items.push(
        <mesh key={j} position={[x, y, z]} castShadow>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshStandardMaterial
            color={type === 'gold-balls' ? '#facc15' : type === 'silver-balls' ? '#e5e7eb' : '#fffaf0'}
            roughness={0.05}
            metalness={type === 'pearls' ? 0.5 : 0.85}
          />
        </mesh>
      );
    } else if (type === 'sprinkles') {
      items.push(
        <mesh key={j} position={[x, y, z]} rotation={[0, angle, 0]}>
          <boxGeometry args={[0.02, 0.008, 0.06]} />
          <meshStandardMaterial color={['#f472b6', '#60a5fa', '#fbbf24', '#a78bfa'][j % 4]} />
        </mesh>
      );
    } else if (['chocolate', 'kitkat'].includes(type)) {
      items.push(
        <mesh key={j} position={[x, y + 0.02, z]} rotation={[0.3, angle, 0.2]} castShadow>
          <boxGeometry args={type === 'kitkat' ? [0.04, 0.16, 0.025] : [0.08, 0.02, 0.04]} />
          <meshStandardMaterial color={decoColor} roughness={0.35} />
        </mesh>
      );
    } else if (['macarons', 'cookies', 'oreos', 'donuts'].includes(type)) {
      items.push(
        <mesh key={j} position={[x, y + 0.03, z]} rotation={[Math.PI / 2, 0, angle]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, type === 'macarons' ? 0.035 : 0.025, 18]} />
          <meshStandardMaterial color={type === 'oreos' ? '#1f1713' : type === 'donuts' ? '#f9a8d4' : decoColor} roughness={0.38} />
        </mesh>
      );
    } else if (['stars', 'hearts'].includes(type)) {
      items.push(
        <Text key={j} position={[x, y + 0.035, z]} rotation={[-Math.PI / 2, 0, angle]} fontSize={0.09} color={decoColor} anchorX="center" anchorY="middle">
          {type === 'stars' ? '★' : '♥'}
        </Text>
      );
    } else if (['ribbons', 'bows', 'crown'].includes(type)) {
      items.push(
        <Text key={j} position={[x, y + 0.045, z]} rotation={[-Math.PI / 2, 0, angle]} fontSize={type === 'crown' ? 0.12 : 0.09} color={decoColor} anchorX="center" anchorY="middle">
          {type === 'crown' ? '♛' : type === 'bows' ? ' bow ' : ' ribbon '}
        </Text>
      );
    }
  }

  return <group>{items}</group>;
}

function renderCandles(baseY: number, spread: number, sparkle = false) {
  const candles = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * spread * 0.5;
    candles.push(
      <group key={i} position={[x, baseY, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.14, 8]} />
          <meshStandardMaterial color={['#f472b6', '#60a5fa', '#fbbf24'][i]} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <sphereGeometry args={[sparkle ? 0.026 : 0.018, 8, 8]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={sparkle ? 1.2 : 0.6} />
        </mesh>
        {sparkle && <pointLight position={[0, 0.1, 0]} color="#fbbf24" intensity={0.28} distance={0.7} />}
      </group>
    );
  }
  return candles;
}
