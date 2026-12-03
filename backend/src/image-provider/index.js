// backend/src/image-provider/index.js
// Central provider abstraction coordinator for Cakelytix Stage 4 2D AI preview generation

const { buildCakeImagePrompt } = require('../cake-preview-prompt');
const { savePreviewImage, generateSvgPreview } = require('../preview-storage');
const { generateWithCloudflare, sanitizeCloudflareError } = require('./cloudflare-provider');
const { generateWithGemini, sanitizeGeminiError } = require('./gemini-provider');

/**
 * Resolves the currently configured AI image generation provider.
 * Supports: 'cloudflare' and 'gemini'.
 * Selects based on IMAGE_PROVIDER. Defaults to 'cloudflare'.
 */
function getActiveProviderName() {
  const envVal = (process.env.IMAGE_PROVIDER || '').trim().toLowerCase();
  if (envVal === 'cloudflare' || envVal === 'cloudflare-workers-ai') {
    return 'cloudflare';
  }
  if (envVal === 'gemini') {
    return 'gemini';
  }
  // Default fallback if unset
  if (process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CLOUDFLARE_API_TOKEN) {
    return 'cloudflare';
  }
  if (process.env.GEMINI_API_KEY) {
    return 'gemini';
  }
  return 'cloudflare';
}

/**
 * Generates a 2D preview image for a cake design specification using the active provider.
 * Never reports a procedural SVG fallback as an AI-generated preview.
 * Never falls back to Gemini if Cloudflare fails.
 */
async function generateCakeDesignPreview({ designId, specification, additionalInstructions = '', pool }) {
  const { prompt, designHash, negativePrompt } = buildCakeImagePrompt(specification, additionalInstructions);
  const activeProvider = getActiveProviderName();

  // Immediately transition state to 'generating', clear prior error category, and record design_hash
  if (pool) {
    try {
      await pool.query(
        `UPDATE cake_designs SET preview_status = 'generating', preview_error_category = NULL, design_hash = $1 WHERE id = $2`,
        [designHash, designId]
      );
    } catch (startErr) {
      console.error('[AI Preview] Failed to set generating status:', startErr.message);
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    console.log('[AI Preview]', { designId, provider: activeProvider, status: 'generating' });
  }

  // Execute generation using strictly the configured provider
  let result;
  if (activeProvider === 'cloudflare') {
    result = await generateWithCloudflare({ prompt, negativePrompt });
  } else if (activeProvider === 'gemini') {
    result = await generateWithGemini({ prompt, negativePrompt });
  } else {
    result = {
      success: false,
      provider: activeProvider,
      model: 'unknown',
      errorCategory: 'configuration_error',
      errorMessage: `Unsupported AI image provider: ${activeProvider}`,
      clientMessage: 'AI preview generation provider is misconfigured.',
    };
  }

  // Handle Success
  if (result.success && result.buffer && result.buffer.length > 0) {
    const saved = savePreviewImage({
      designId,
      buffer: result.buffer,
      extension: result.extension || 'jpg',
    });

    const metadata = {
      provider: result.provider,
      model: result.model,
      mimeType: result.mimeType,
      aspectRatio: '1:1',
      generatedAt: new Date().toISOString(),
      negativePrompt,
    };

    if (pool) {
      try {
        await pool.query(
          `UPDATE cake_designs
           SET design_hash = $1,
               preview_image_url = $2,
               preview_thumbnail_url = $2,
               preview_prompt = $3,
               preview_status = 'ready',
               preview_generated_at = NOW(),
               preview_metadata = $4,
               preview_error_category = NULL
           WHERE id = $5`,
          [
            designHash,
            saved.url,
            prompt,
            JSON.stringify(metadata),
            designId,
          ]
        );

        try {
          await pool.query(
            `INSERT INTO cake_design_previews (
               design_id, user_id, design_hash, prompt, image_url, status, provider, model_name, metadata
             ) VALUES ($1, COALESCE((SELECT user_id FROM cake_designs WHERE id = $1), 1), $2, $3, $4, 'ready', $5, $6, $7)`,
            [
              designId,
              designHash,
              prompt,
              saved.url,
              result.provider,
              result.model,
              JSON.stringify(metadata),
            ]
          );
        } catch (_) {
          // Compatibility with legacy schemas without provider column
          try {
            await pool.query(
              `INSERT INTO cake_design_previews (
                 design_id, user_id, design_hash, prompt, image_url, status, model_name, metadata
               ) VALUES ($1, COALESCE((SELECT user_id FROM cake_designs WHERE id = $1), 1), $2, $3, $4, 'ready', $5, $6)`,
              [
                designId,
                designHash,
                prompt,
                saved.url,
                result.model,
                JSON.stringify(metadata),
              ]
            );
          } catch (insertErr) {
            console.error('[AI Preview] Secondary preview history insert skipped:', insertErr.message);
          }
        }
      } catch (dbErr) {
        console.error('[AI Preview] Failed to persist preview in DB:', dbErr.message);
      }
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log('[AI Preview]', {
        designId,
        provider: result.provider,
        model: result.model,
        status: 'ready',
        mimeType: result.mimeType,
        size: result.buffer.length,
      });
    }

    return {
      success: true,
      designId,
      previewImageUrl: saved.url,
      previewThumbnailUrl: saved.url,
      previewPrompt: prompt,
      previewStatus: 'ready',
      previewGeneratedAt: metadata.generatedAt,
      previewMetadata: metadata,
      designHash,
      provider: result.provider,
      model: result.model,
      isRealAiImage: true,
      allowRetry: false,
      // Snake-case aliases for convenience
      preview_image_url: saved.url,
      preview_thumbnail_url: saved.url,
      preview_prompt: prompt,
      preview_status: 'ready',
      preview_generated_at: metadata.generatedAt,
      preview_metadata: metadata,
      preview_error_category: null,
      design_hash: designHash,
    };
  }

  // Handle Failure
  const errorCategory = result.errorCategory || 'provider_unavailable';
  const clientMessage = result.clientMessage ||
    'AI preview generation is temporarily unavailable. Your editable 3D design is safely saved. Please try again later.';

  const failMetadata = {
    provider: result.provider,
    model: result.model,
    failedAt: new Date().toISOString(),
    errorCategory,
  };

  if (pool) {
    try {
      await pool.query(
        `UPDATE cake_designs
         SET preview_status = 'failed',
             preview_error_category = $1,
             preview_generated_at = NOW(),
             preview_metadata = $2
         WHERE id = $3`,
        [
          errorCategory,
          JSON.stringify(failMetadata),
          designId,
        ]
      );

      try {
        await pool.query(
          `INSERT INTO cake_design_previews (
             design_id, user_id, design_hash, prompt, image_url, status, provider, model_name, metadata
           ) VALUES ($1, COALESCE((SELECT user_id FROM cake_designs WHERE id = $1), 1), $2, $3, NULL, 'failed', $4, $5, $6)`,
          [
            designId,
            designHash,
            prompt,
            result.provider,
            result.model,
            JSON.stringify(failMetadata),
          ]
        );
      } catch (_) {
        try {
          await pool.query(
            `INSERT INTO cake_design_previews (
               design_id, user_id, design_hash, prompt, image_url, status, model_name, metadata
             ) VALUES ($1, COALESCE((SELECT user_id FROM cake_designs WHERE id = $1), 1), $2, $3, NULL, 'failed', $4, $5)`,
            [
              designId,
              designHash,
              prompt,
              result.model,
              JSON.stringify(failMetadata),
            ]
          );
        } catch (_) {}
      }
    } catch (dbErr) {
      console.error('[AI Preview] Failed to persist failed status in DB:', dbErr.message);
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    console.log('[AI Preview]', {
      designId,
      provider: result.provider,
      model: result.model,
      status: 'failed',
      errorCategory,
    });
  }

  return {
    success: false,
    designId,
    previewImageUrl: null,
    previewPrompt: prompt,
    previewStatus: 'failed',
    previewGeneratedAt: failMetadata.failedAt,
    previewMetadata: failMetadata,
    errorCategory,
    previewErrorCategory: errorCategory,
    message: clientMessage,
    designHash,
    allowRetry: true,
    isRealAiImage: false,
    provider: result.provider,
    model: result.model,
    // Snake-case aliases
    preview_status: 'failed',
    preview_error_category: errorCategory,
    preview_metadata: failMetadata,
    preview_generated_at: failMetadata.failedAt,
  };
}

/**
 * Returns a clearly labelled local procedural SVG schematic.
 * This is NEVER saved or represented as an AI-generated preview.
 */
function getLocalProceduralSchematic(specification) {
  const svg = generateSvgPreview(specification);
  return {
    isProceduralPlaceholder: true,
    label: 'Local 2D Procedural Schematic (Not AI Generated)',
    svgString: svg.toString('utf8'),
  };
}

module.exports = {
  getActiveProviderName,
  generateCakeDesignPreview,
  getLocalProceduralSchematic,
  sanitizeCloudflareError,
  sanitizeGeminiError,
};
