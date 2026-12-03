import { useState } from 'react';
import { Cake } from 'lucide-react';

function resolveCakeImageUrl(
  src?: string | null,
  updatedAt?: string | null
): string | null {
  if (!src || typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed) return null;

  let fullUrl = trimmed;
  // If path is relative to /api, resolve against backend server origin if VITE_API_URL is configured
  if (
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('data:') &&
    !trimmed.startsWith('blob:')
  ) {
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const serverOrigin = apiBase.replace(/\/api\/?$/, '');
    fullUrl = `${serverOrigin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }

  // Append cache-busting query only when an updated_at timestamp is explicitly provided
  if (updatedAt && typeof updatedAt === 'string') {
    const separator = fullUrl.includes('?') ? '&' : '?';
    return `${fullUrl}${separator}v=${encodeURIComponent(updatedAt)}`;
  }

  return fullUrl;
}

export interface CakeImageProps {
  src?: string | null;
  cake?: {
    id?: number | string;
    image_url?: string | null;
    imageUrl?: string | null;
    image?: string | null;
    name?: string;
    title?: string;
    updated_at?: string | null;
    updatedAt?: string | null;
    [key: string]: unknown;
  };
  alt?: string;
  className?: string;
  fallbackText?: string;
  loading?: 'lazy' | 'eager';
  updatedAt?: string | null;
}

export default function CakeImage({
  src,
  cake,
  alt,
  className = '',
  fallbackText,
  loading = 'lazy',
  updatedAt,
}: CakeImageProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Exact fallback precedence required: cake.image_url ?? cake.imageUrl ?? cake.image ?? src
  const rawImageSrc = cake?.image_url ?? cake?.imageUrl ?? cake?.image ?? src ?? null;
  const imageTimestamp = updatedAt ?? (cake?.updated_at || cake?.updatedAt || null);
  const resolvedSrc = resolveCakeImageUrl(rawImageSrc, imageTimestamp);
  const imageAlt = alt || cake?.name || cake?.title || 'Celebration Cake';

  // If no source provided or failed to load, display the neutral per-card placeholder
  if (!resolvedSrc || hasError) {
    return (
      <div
        className={`clx-cake-image-placeholder ${className}`}
        role="img"
        aria-label={imageAlt}
        style={{
          width: '100%',
          height: '100%',
          minHeight: 180,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg, var(--clx-card-bg, #1a1622), var(--clx-surface, #120f18))',
          color: 'var(--clx-muted, #94a3b8)',
          border: '1px dashed rgba(255, 255, 255, 0.1)',
          borderRadius: 8,
          padding: 16,
          boxSizing: 'border-box',
          textAlign: 'center',
          userSelect: 'none',
        }}
      >
        <Cake size={36} strokeWidth={1.5} style={{ opacity: 0.6, marginBottom: 8 }} />
        <span style={{ fontSize: '0.8rem', fontWeight: 500, letterSpacing: '0.02em', opacity: 0.75 }}>
          {fallbackText || 'Image coming soon'}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`clx-cake-image-wrapper ${className}`}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: 'rgba(0, 0, 0, 0.05)',
      }}
    >
      <img
        src={resolvedSrc}
        alt={imageAlt}
        loading={loading}
        onLoad={() => setIsLoaded(true)}
        onError={() => {
          setHasError(true);
          setIsLoaded(false);
        }}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          transition: 'opacity 0.3s ease, transform 0.4s ease',
          opacity: isLoaded ? 1 : 0.4,
        }}
      />
    </div>
  );
}
