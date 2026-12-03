import { useState } from 'react';
import { Camera, CheckCircle2, ChevronDown, ChevronUp, Copy, Download, RefreshCw, Send, Sparkles, X } from 'lucide-react';
import type { CakeDesignV2 } from '../../types/cakeDesign';
import { ProtectedImage } from '../common/ProtectedImage';
import { api, getSession } from '../../lib/api';

interface CakePreviewModalProps {
  design: CakeDesignV2;
  designId?: number;
  previewImageUrl: string | null;
  previewStatus: 'not_generated' | 'generating' | 'ready' | 'outdated' | 'failed';
  isGenerating: boolean;
  promptText: string | null;
  designHash: string | null;
  onGeneratePreview: () => void;
  onClose: () => void;
}

export default function CakePreviewModal({
  design,
  designId,
  previewImageUrl,
  previewStatus,
  isGenerating,
  promptText,
  designHash,
  onGeneratePreview,
  onClose,
}: CakePreviewModalProps) {
  const [showPromptDetails, setShowPromptDetails] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [galleryConsent, setGalleryConsent] = useState(false);
  const [galleryCaption, setGalleryCaption] = useState('');
  const [isSubmittingGallery, setIsSubmittingGallery] = useState(false);
  const [gallerySubmitted, setGallerySubmitted] = useState(false);
  const [galleryMessage, setGalleryMessage] = useState<string | null>(null);

  const copyPromptToClipboard = () => {
    if (!promptText) return;
    navigator.clipboard.writeText(promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const handleDownload = async () => {
    if (!previewImageUrl) return;
    try {
      const token = getSession()?.token;
      const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const targetId = designId || design.id;
      const downloadUrl = targetId
        ? `${apiBase}/designs/${targetId}/preview-image`
        : (previewImageUrl.startsWith('http')
            ? previewImageUrl
            : `${apiBase.replace(/\/api$/, '')}${previewImageUrl.startsWith('/') ? '' : '/'}${previewImageUrl}`);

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
      link.download = `${baseName}-2d-preview.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const link = document.createElement('a');
      link.href = previewImageUrl;
      link.download = `${(design.name || 'cake-preview').toLowerCase().replace(/\s+/g, '-')}-2d-preview.jpg`;
      link.click();
    }
  };

  const handleSubmitToGallery = async () => {
    if (!designId || !galleryConsent) return;
    setIsSubmittingGallery(true);
    setGalleryMessage(null);
    try {
      await api('/customer/gallery/submit', {
        method: 'POST',
        body: JSON.stringify({
          designId,
          consentToFeature: true,
          caption: galleryCaption.trim() || undefined,
        }),
      });
      setGallerySubmitted(true);
      setGalleryMessage('Submitted for moderation! Our bakery team will review this design for the public gallery.');
    } catch (err) {
      setGalleryMessage(err instanceof Error ? err.message : 'Could not submit design to gallery');
    } finally {
      setIsSubmittingGallery(false);
    }
  };

  return (
    <div className="asset-library-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="asset-library-modal-dialog"
        style={{ maxWidth: '820px', width: '92vw', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="asset-library-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Sparkles size={20} className="text-amber-400" />
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Realistic 2D Cake Preview</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>

        {/* Status notice */}
        {previewStatus === 'outdated' && (
          <div
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              borderRadius: '8px',
              margin: '1rem 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
            }}
          >
            <div style={{ fontSize: '0.85rem', color: '#fef3c7' }}>
              <strong>Preview Outdated:</strong> Your 3D cake design changed since this 2D preview was rendered.
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onGeneratePreview}
              disabled={isGenerating}
              style={{ whiteSpace: 'nowrap' }}
            >
              <RefreshCw size={13} className={isGenerating ? 'animate-spin' : ''} />
              <span>Regenerate</span>
            </button>
          </div>
        )}

        {/* Main image / preview frame */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '420px',
            backgroundColor: '#0c0a09',
            borderRadius: '12px',
            overflow: 'hidden',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '1rem 0',
          }}
        >
          {isGenerating ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <div
                className="animate-spin"
                style={{
                  width: '48px',
                  height: '48px',
                  border: '3px solid rgba(234, 179, 8, 0.2)',
                  borderTopColor: '#eab308',
                  borderRadius: '50%',
                  margin: '0 auto 1.25rem',
                }}
              />
              <h4 style={{ color: '#fef3c7', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                Rendering Realistic Culinary Preview...
              </h4>
              <p style={{ color: '#9ca3af', fontSize: '0.85rem', maxWidth: '360px', margin: '0 auto' }}>
                Synthesizing high-definition culinary studio photography from your 3D cake specification.
              </p>
            </div>
          ) : previewImageUrl ? (
            <ProtectedImage
              src={previewImageUrl}
              designId={designId || design.id}
              cacheKey={design.preview_generated_at || designHash || design.design_hash}
              alt={design.name || 'Realistic Cake Preview'}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <Camera size={44} style={{ color: '#6b7280', margin: '0 auto 1rem' }} />
              <h4 style={{ color: '#f3f4f6', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                No 2D Preview Generated Yet
              </h4>
              <p style={{ color: '#9ca3af', fontSize: '0.85rem', maxWidth: '380px', margin: '0 auto 1.5rem' }}>
                Transform your 3D design into an appetizing culinary photograph with realistic lighting and sugarcraft textures.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onGeneratePreview}
                disabled={isGenerating}
              >
                <Sparkles size={16} />
                <span>Generate Realistic 2D Preview</span>
              </button>
            </div>
          )}
        </div>

        {/* Action bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPromptDetails(!showPromptDetails)}
            >
              {showPromptDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              <span>Inspect AI Prompt</span>
            </button>
            {previewImageUrl && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDownload}
                title="Download image"
              >
                <Download size={14} />
                <span>Download Image</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onGeneratePreview}
              disabled={isGenerating}
            >
              <RefreshCw size={14} className={isGenerating ? 'animate-spin' : ''} />
              <span>{previewImageUrl ? 'Regenerate Preview' : 'Generate Preview'}</span>
            </button>
          </div>
        </div>

        {/* Cake Inspiration Gallery Submission Section */}
        {previewStatus === 'ready' && designId && (
          <div
            style={{
              marginTop: '1.25rem',
              padding: '1rem',
              backgroundColor: 'rgba(168, 85, 247, 0.07)',
              border: '1px solid rgba(168, 85, 247, 0.25)',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Sparkles size={16} className="text-purple-400" />
              <strong style={{ fontSize: '0.9rem', color: '#e9d5ff' }}>Feature in Public Inspiration Gallery</strong>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: '0 0 0.75rem', lineHeight: 1.5 }}>
              Share your custom 2D preview in our public Cake Inspiration Gallery. Only the visual design and cake style are showcased—your private personal data and prices remain strictly confidential.
            </p>

            {gallerySubmitted ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#4ade80', fontSize: '0.85rem', fontWeight: 600 }}>
                <CheckCircle2 size={16} />
                <span>{galleryMessage || 'Submitted for moderation! Our bakery team will review this design.'}</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                <input
                  type="text"
                  placeholder="Add a brief caption or celebration inspiration (optional)"
                  value={galleryCaption}
                  onChange={(e) => setGalleryCaption(e.target.value.slice(0, 300))}
                  style={{
                    fontSize: '0.8rem',
                    padding: '0.4rem 0.75rem',
                    borderRadius: '6px',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    background: 'rgba(0, 0, 0, 0.3)',
                    color: '#fff',
                    outline: 'none',
                  }}
                />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.8rem', color: '#e2e8f0' }}>
                    <input
                      type="checkbox"
                      checked={galleryConsent}
                      onChange={(e) => setGalleryConsent(e.target.checked)}
                      style={{ accentColor: '#a855f7', width: 15, height: 15 }}
                    />
                    <span>I consent to feature this 2D cake preview in the public Inspiration Gallery.</span>
                  </label>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSubmitToGallery}
                    disabled={!galleryConsent || isSubmittingGallery}
                    style={{
                      backgroundColor: '#9333ea',
                      borderColor: '#9333ea',
                      fontSize: '0.8rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <Send size={13} />
                    <span>{isSubmittingGallery ? 'Submitting...' : 'Submit to Gallery'}</span>
                  </button>
                </div>

                {galleryMessage && !gallerySubmitted && (
                  <div style={{ fontSize: '0.8rem', color: '#f87171', marginTop: '0.25rem' }}>
                    {galleryMessage}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Collapsible prompt inspection card */}
        {showPromptDetails && (
          <div
            style={{
              marginTop: '1.25rem',
              padding: '1rem',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#9ca3af', fontWeight: 600 }}>
                Structured Culinary Prompt
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                onClick={copyPromptToClipboard}
              >
                {copiedPrompt ? <CheckCircle2 size={13} className="text-emerald-400" /> : <Copy size={13} />}
                <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre
              style={{
                fontSize: '0.8rem',
                lineHeight: 1.5,
                color: '#e2e8f0',
                whiteSpace: 'pre-wrap',
                fontFamily: 'monospace',
                backgroundColor: 'rgba(0, 0, 0, 0.3)',
                padding: '0.75rem',
                borderRadius: '6px',
                maxHeight: '180px',
                overflowY: 'auto',
              }}
            >
              {promptText || 'Generating structured prompt from design...'}
            </pre>
            {designHash && (
              <div style={{ marginTop: '0.5rem', fontSize: '0.72rem', color: '#6b7280', fontFamily: 'monospace' }}>
                Design Hash: {designHash}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
