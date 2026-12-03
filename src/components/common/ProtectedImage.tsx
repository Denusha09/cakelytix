import React, { useState, useEffect } from 'react';
import { getSession } from '../../lib/api';

export interface ProtectedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  designId?: number | string | null;
  cacheKey?: string | null;
  fallback?: React.ReactNode;
}

export function ProtectedImage({
  src,
  designId,
  cacheKey,
  fallback,
  alt,
  className,
  style,
  ...props
}: ProtectedImageProps) {
  const isDirect = Boolean(!src || src.startsWith('blob:') || src.startsWith('data:'));
  const [blobUrl, setBlobUrl] = useState<string | null>(() => (isDirect ? src || null : null));
  const [loading, setLoading] = useState<boolean>(() => !isDirect && Boolean(src || designId));
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    if (!src && !designId) return;
    if (src && (src.startsWith('blob:') || src.startsWith('data:'))) return;

    let active = true;
    let createdUrl: string | null = null;

    Promise.resolve().then(() => {
      if (active) {
        setLoading(true);
        setError(false);
      }
    });

    const token = getSession()?.token;
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const serverOrigin = apiBase.replace(/\/api$/, '');

    // Canonical route resolution for design previews
    let routePath = src || '';
    if (designId) {
      routePath = `/api/designs/${designId}/preview-image`;
    } else if (src && src.includes('/generated-previews/cake-preview-')) {
      const match = src.match(/cake-preview-(\d+)-/);
      if (match && match[1]) {
        routePath = `/api/designs/${match[1]}/preview-image`;
      }
    } else if (src && src.startsWith('/designs/')) {
      routePath = `/api${src}`;
    }

    let fullUrl = routePath.startsWith('http')
      ? routePath
      : `${serverOrigin}${routePath.startsWith('/') ? '' : '/'}${routePath}`;

    if (cacheKey) {
      const separator = fullUrl.includes('?') ? '&' : '?';
      fullUrl = `${fullUrl}${separator}v=${encodeURIComponent(cacheKey)}`;
    }

    fetch(fullUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
        setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src, designId, cacheKey]);

  const effectiveSrc = isDirect ? src : blobUrl;

  if (loading) {
    return (
      <div
        className={`protected-image-loading ${className || ''}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(0,0,0,0.06)',
          ...style,
        }}
      >
        <span className="text-xs text-stone-400">Loading preview…</span>
      </div>
    );
  }

  if (error || !effectiveSrc) {
    return fallback ? <>{fallback}</> : null;
  }

  return <img src={effectiveSrc} alt={alt || 'Cake Preview'} className={className} style={style} {...props} />;
}
