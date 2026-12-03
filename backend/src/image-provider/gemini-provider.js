// backend/src/image-provider/gemini-provider.js
// Gemini realistic preview generation service for Cakelytix Stage 4

const { validateImageBuffer } = require('./image-validator');

/**
 * Sanitizes error messages to strictly ensure API keys and bearer tokens are never exposed.
 */
function sanitizeGeminiError(err, apiKey) {
  if (!err) return 'Unknown generation error';
  let message = typeof err === 'string' ? err : err.message || 'Generation failed';
  if (apiKey) {
    message = message.split(apiKey).join('[REDACTED_API_KEY]');
  }
  message = message.replace(/key=[a-zA-Z0-9_\-]+/gi, 'key=[REDACTED]');
  message = message.replace(/Bearer\s+[a-zA-Z0-9_.\-]+/gi, 'Bearer [REDACTED]');
  return message;
}

/**
 * Executes image generation against Google Gemini / Imagen.
 *
 * @param {Object} params
 * @param {string} params.prompt Sanitized prompt
 * @param {string} [params.negativePrompt]
 * @returns {Promise<{
 *   success: boolean,
 *   buffer?: Buffer,
 *   mimeType?: string,
 *   extension?: string,
 *   provider: string,
 *   model: string,
 *   errorCategory?: string,
 *   errorMessage?: string,
 *   clientMessage?: string,
 * }>}
 */
async function generateWithGemini({ prompt, negativePrompt }) {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const geminiImageEnabled = process.env.GEMINI_IMAGE_ENABLED !== 'false';
  const modelName = (process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image').trim();
  const timeoutMs = Number(process.env.GEMINI_IMAGE_TIMEOUT_MS) || 25000;

  if (!geminiKey || geminiKey === 'placeholder' || !geminiImageEnabled) {
    return {
      success: false,
      provider: 'gemini',
      model: modelName,
      errorCategory: 'configuration_error',
      errorMessage: 'AI image generation credentials are not configured or the service is disabled.',
      clientMessage: 'AI preview generation credentials are not configured or the service is disabled.',
    };
  }

  let imageBuffer = null;
  let imageMime = 'image/jpeg';
  let rawError = null;

  try {
    const { GoogleGenAI } = require('@google/genai');
    const ai = new GoogleGenAI({ apiKey: geminiKey });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // Attempt 1: generateContent with multimodal image models
      if (modelName.includes('gemini') || modelName.includes('image')) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: `Generate a realistic, photographic image of the following cake:\n${prompt}`,
          });

          const parts = response?.candidates?.[0]?.content?.parts;
          if (Array.isArray(parts)) {
            for (const part of parts) {
              if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('image/')) {
                imageBuffer = Buffer.from(part.inlineData.data, 'base64');
                imageMime = part.inlineData.mimeType;
                break;
              }
            }
          }
        } catch (contentErr) {
          rawError = contentErr;
        }
      }

      // Attempt 2: generateImages if model is Imagen or if Attempt 1 didn't yield an image
      if (!imageBuffer) {
        try {
          const response = await ai.models.generateImages({
            model: modelName.startsWith('imagen') ? modelName : 'imagen-3.0-generate-002',
            prompt,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '1:1',
            },
          });

          const imageBytes = response?.generatedImages?.[0]?.image?.imageBytes;
          if (imageBytes) {
            imageBuffer = Buffer.from(imageBytes, 'base64');
            imageMime = 'image/jpeg';
          }
        } catch (genImagesErr) {
          if (!rawError) rawError = genImagesErr;
        }
      }

      clearTimeout(timer);
    } catch (abortOrExecErr) {
      clearTimeout(timer);
      rawError = abortOrExecErr;
    }
  } catch (sdkErr) {
    rawError = sdkErr;
  }

  // If we got a buffer, validate it
  if (imageBuffer && imageBuffer.length > 0) {
    const validation = validateImageBuffer(imageBuffer);
    if (validation.isValid) {
      return {
        success: true,
        buffer: imageBuffer,
        mimeType: validation.mimeType,
        extension: validation.extension,
        provider: 'gemini',
        model: modelName,
      };
    }
  }

  // Failure mapping
  const sanitized = sanitizeGeminiError(rawError, geminiKey);
  let errorCategory = 'provider_unavailable';
  if (rawError?.name === 'AbortError' || rawError?.message?.includes('timeout')) {
    errorCategory = 'provider_unavailable';
  } else if (rawError?.status === 429 || sanitized.includes('quota') || sanitized.includes('RESOURCE_EXHAUSTED')) {
    errorCategory = 'quota_exhausted';
  } else if (sanitized.includes('rate') || rawError?.status === 429) {
    errorCategory = 'rate_limited';
  } else if (rawError?.status === 404 || sanitized.includes('not found') || sanitized.includes('unsupported') || sanitized.includes('invalid')) {
    errorCategory = 'invalid_response';
  }

  let clientMessage = 'AI preview generation is temporarily unavailable. Your editable 3D design is safely saved. Please try again later.';
  if (errorCategory === 'quota_exhausted') {
    clientMessage = 'AI preview generation is temporarily unavailable because the provider quota has been reached. Your editable 3D design is safely saved. Please try again later.';
  } else if (errorCategory === 'rate_limited') {
    clientMessage = 'AI preview generation is temporarily busy due to rate limits. Your design is safely saved. Please wait a moment and try again.';
  }

  return {
    success: false,
    provider: 'gemini',
    model: modelName,
    errorCategory,
    errorMessage: sanitized,
    clientMessage,
  };
}

module.exports = {
  generateWithGemini,
  sanitizeGeminiError,
};
