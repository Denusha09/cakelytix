// backend/src/image-provider/cloudflare-provider.js
// Cloudflare Workers AI image generation provider for Cakelytix Stage 4

const { validateImageBuffer } = require('./image-validator');

/**
 * Sanitizes error strings to ensure Cloudflare API tokens, Account IDs, and Bearer strings
 * are never leaked to logs, database records, or HTTP responses.
 */
function sanitizeCloudflareError(err, apiToken, accountId) {
  if (!err) return 'Unknown Cloudflare Workers AI error';
  let message = typeof err === 'string' ? err : err.message || 'Generation failed';
  message = message.replace(/Bearer\s+[^\s,;)\]]+/gi, 'Bearer [REDACTED]');
  message = message.replace(/accounts\/[a-zA-Z0-9_\-]+/gi, 'accounts/[REDACTED]');
  if (apiToken) {
    message = message.split(apiToken).join('[REDACTED_API_TOKEN]');
  }
  if (accountId) {
    message = message.split(accountId).join('[REDACTED_ACCOUNT_ID]');
  }
  return message;
}

/**
 * Executes image generation against Cloudflare Workers AI.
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
async function generateWithCloudflare({ prompt, negativePrompt }) {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const modelName = (process.env.CLOUDFLARE_IMAGE_MODEL || '@cf/black-forest-labs/flux-1-schnell').trim();
  const timeoutMs = Number(process.env.CLOUDFLARE_IMAGE_TIMEOUT_MS) || 35000;

  // 1. Validate configuration credentials
  if (!accountId || !apiToken) {
    return {
      success: false,
      provider: 'cloudflare-workers-ai',
      model: modelName,
      errorCategory: 'configuration_error',
      errorMessage: 'Cloudflare Workers AI credentials are not configured.',
      clientMessage: 'AI preview generation credentials are not configured.',
    };
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelName}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const payload = { prompt };
    // Flux models (e.g. @cf/black-forest-labs/flux-1-schnell) strictly reject negative_prompt with HTTP 400.
    // Only models that support negative_prompt (e.g. Stable Diffusion / SDXL) should include it.
    const supportsNegativePrompt = !modelName.toLowerCase().includes('flux') &&
      Boolean(negativePrompt && typeof negativePrompt === 'string' && negativePrompt.trim());
    if (supportsNegativePrompt) {
      payload.negative_prompt = negativePrompt.trim();
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timer);

    const status = response.status;
    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    // 2. Handle HTTP error status codes honestly
    if (!response.ok) {
      let rawErrorBody = '';
      try {
        rawErrorBody = await response.text();
      } catch (_) {
        // ignore read error
      }

      const sanitizedDetails = sanitizeCloudflareError(rawErrorBody, apiToken, accountId);
      const lowerDetails = sanitizedDetails.toLowerCase();

      if (status === 401 || status === 403) {
        return {
          success: false,
          provider: 'cloudflare-workers-ai',
          model: modelName,
          errorCategory: 'configuration_error',
          errorMessage: `Cloudflare authorization failed (HTTP ${status}): ${sanitizedDetails}`,
          clientMessage: 'AI image generation service is unauthorized or credentials are invalid.',
        };
      }

      if (status === 429 || lowerDetails.includes('quota') || lowerDetails.includes('rate limit')) {
        const isQuota = (lowerDetails.includes('quota') || lowerDetails.includes('daily limit') || lowerDetails.includes('usage limit')) && !lowerDetails.includes('rate limit');
        const category = isQuota ? 'quota_exhausted' : 'rate_limited';
        return {
          success: false,
          provider: 'cloudflare-workers-ai',
          model: modelName,
          errorCategory: category,
          errorMessage: `Cloudflare rate limit/quota reached (HTTP ${status}): ${sanitizedDetails}`,
          clientMessage: category === 'quota_exhausted'
            ? 'AI preview generation is temporarily unavailable because the provider quota has been reached. Your editable 3D design is safely saved. Please try again later.'
            : 'AI preview generation is temporarily busy due to rate limits. Your design is safely saved. Please wait a moment and try again.',
        };
      }

      if (status >= 500) {
        return {
          success: false,
          provider: 'cloudflare-workers-ai',
          model: modelName,
          errorCategory: 'provider_unavailable',
          errorMessage: `Cloudflare Workers AI service error (HTTP ${status}): ${sanitizedDetails}`,
          clientMessage: 'AI preview generation is temporarily unavailable. Your editable 3D design is safely saved. Please try again later.',
        };
      }

      // Any other non-ok HTTP status (e.g. 400 Bad Request / 404 / 422)
      return {
        success: false,
        provider: 'cloudflare-workers-ai',
        model: modelName,
        errorCategory: 'invalid_response',
        errorMessage: `Cloudflare Workers AI rejected request (HTTP ${status}): ${sanitizedDetails}`,
        clientMessage: 'AI image generation returned an invalid response. Please try again.',
      };
    }

    // 3. Process 200 OK Response (binary or JSON/base64)
    let candidateBuffer = null;

    if (contentType.includes('application/json')) {
      const json = await response.json();

      // Check Cloudflare standard error structure inside JSON
      if (json.success === false || Array.isArray(json.errors) && json.errors.length > 0) {
        const errorMsg = json.errors?.map((e) => `${e.code || ''}: ${e.message || ''}`).join('; ') || 'Unknown JSON error';
        const sanitized = sanitizeCloudflareError(errorMsg, apiToken, accountId);
        const isQuota = sanitized.toLowerCase().includes('quota') || sanitized.toLowerCase().includes('exceeded');
        return {
          success: false,
          provider: 'cloudflare-workers-ai',
          model: modelName,
          errorCategory: isQuota ? 'quota_exhausted' : 'invalid_response',
          errorMessage: `Cloudflare JSON error: ${sanitized}`,
          clientMessage: isQuota
            ? 'AI preview generation is temporarily unavailable because the provider quota has been reached.'
            : 'AI image generation returned an unexpected response format.',
        };
      }

      // Extract image data from JSON response
      const rawImage = json.result?.image || json.result || json.image;
      if (typeof rawImage === 'string') {
        const base64Clean = rawImage.replace(/^data:image\/[a-z0-9+]+;base64,/i, '').trim();
        candidateBuffer = Buffer.from(base64Clean, 'base64');
      } else {
        return {
          success: false,
          provider: 'cloudflare-workers-ai',
          model: modelName,
          errorCategory: 'invalid_response',
          errorMessage: 'Cloudflare JSON response did not contain an image string field.',
          clientMessage: 'AI image generation returned a non-image payload.',
        };
      }
    } else {
      // Binary response (e.g. image/png, image/jpeg, application/octet-stream)
      const arrayBuffer = await response.arrayBuffer();
      candidateBuffer = Buffer.from(arrayBuffer);
    }

    // 4. Validate binary magic bytes before accepting as real image
    const validation = validateImageBuffer(candidateBuffer);
    if (!validation.isValid) {
      return {
        success: false,
        provider: 'cloudflare-workers-ai',
        model: modelName,
        errorCategory: 'invalid_response',
        errorMessage: `Cloudflare response failed image validation: ${validation.reason}`,
        clientMessage: 'AI image generation returned an invalid image stream.',
      };
    }

    // 5. Success! Return real validated image buffer
    return {
      success: true,
      buffer: candidateBuffer,
      mimeType: validation.mimeType,
      extension: validation.extension,
      provider: 'cloudflare-workers-ai',
      model: modelName,
    };
  } catch (err) {
    clearTimeout(timer);
    const sanitized = sanitizeCloudflareError(err, apiToken, accountId);
    const isTimeout = err?.name === 'AbortError' || sanitized.toLowerCase().includes('timeout');

    return {
      success: false,
      provider: 'cloudflare-workers-ai',
      model: modelName,
      errorCategory: 'provider_unavailable',
      errorMessage: isTimeout ? 'Cloudflare Workers AI request timed out.' : `Cloudflare Workers AI connection error: ${sanitized}`,
      clientMessage: 'AI preview generation is temporarily unavailable. Your editable 3D design is safely saved. Please try again later.',
    };
  }
}

module.exports = {
  generateWithCloudflare,
  sanitizeCloudflareError,
};
