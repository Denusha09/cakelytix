// backend/src/image-provider/image-validator.js
// Validates image byte signatures (magic bytes) to ensure received payloads are real images.

/**
 * Checks whether a buffer contains a valid PNG, JPEG, or WebP image signature.
 * @param {Buffer} buffer
 * @returns {{ isValid: boolean, mimeType?: string, extension?: string, reason?: string }}
 */
function validateImageBuffer(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    return { isValid: false, reason: 'Payload is not a valid binary buffer' };
  }

  if (buffer.length < 16) {
    return { isValid: false, reason: 'Image buffer too small (under 16 bytes)' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { isValid: true, mimeType: 'image/png', extension: 'png' };
  }

  // JPEG / JPG: FF D8 FF
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { isValid: true, mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // WebP: 'RIFF' at 0..3 and 'WEBP' at 8..11
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { isValid: true, mimeType: 'image/webp', extension: 'webp' };
  }

  return { isValid: false, reason: 'Buffer does not match valid PNG, JPEG, or WebP magic bytes' };
}

module.exports = {
  validateImageBuffer,
};
