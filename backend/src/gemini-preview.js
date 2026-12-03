// backend/src/gemini-preview.js
// Backward-compatible entrypoint delegating to the unified AI Image Provider architecture.

const {
  getActiveProviderName,
  generateCakeDesignPreview,
  getLocalProceduralSchematic,
  sanitizeGeminiError,
} = require('./image-provider');

module.exports = {
  getActiveProviderName,
  generateCakeDesignPreview,
  getLocalProceduralSchematic,
  sanitizeErrorMessage: sanitizeGeminiError,
};
