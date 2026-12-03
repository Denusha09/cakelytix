#!/usr/bin/env node
// backend/scripts/test-cloudflare-health.js
// Development-only health check script for Cloudflare Workers AI image generation.
// Generates one test image, saves it temporarily, reports MIME type and byte size, then removes it.

const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();

const { generateWithCloudflare } = require('../src/image-provider/cloudflare-provider');

async function checkCloudflareHealth() {
  console.log('=== Cloudflare Workers AI Image Generation Health Check ===');

  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const modelName = (process.env.CLOUDFLARE_IMAGE_MODEL || '@cf/black-forest-labs/flux-1-schnell').trim();

  console.log(`Provider: Cloudflare Workers AI`);
  console.log(`Configured Model: ${modelName}`);
  console.log(`Account ID Configured: ${accountId ? 'YES (configured)' : 'NO (missing)'}`);
  console.log(`API Token Configured: ${apiToken ? 'YES (configured)' : 'NO (missing)'}`);

  if (!accountId || !apiToken) {
    console.warn('\n[!] Cloudflare credentials are not configured in backend/.env.');
    console.warn('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to run a live health check.');
    return {
      success: false,
      skipped: true,
      reason: 'credentials_missing',
    };
  }

  const testPrompt = 'Artisan celebratory birthday cake with smooth vanilla buttercream, pastel macarons, and warm studio lighting, 8k photographic';
  console.log(`\nSending generation request to Cloudflare Workers AI...`);
  console.log(`Prompt: "${testPrompt}"`);

  const startTime = Date.now();
  const result = await generateWithCloudflare({ prompt: testPrompt });
  const durationMs = Date.now() - startTime;

  if (!result.success) {
    console.error(`\n[X] Generation Failed (${durationMs}ms)`);
    console.error(`Error Category: ${result.errorCategory}`);
    console.error(`Client Message: ${result.clientMessage}`);
    console.error(`Detail: ${result.errorMessage}`);
    return {
      success: false,
      errorCategory: result.errorCategory,
      durationMs,
    };
  }

  console.log(`\n[✓] Cloudflare Workers AI Response Succeeded (${durationMs}ms)!`);
  console.log(`MIME Type: ${result.mimeType}`);
  console.log(`Byte Size: ${result.buffer.length} bytes`);
  console.log(`Model Used: ${result.model}`);

  // Save temporarily to verify filesystem write
  const tempDir = path.resolve(__dirname, '../public/generated-previews');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  const tempFilePath = path.resolve(tempDir, `health-check-temp-${Date.now()}.${result.extension || 'jpg'}`);
  fs.writeFileSync(tempFilePath, result.buffer);

  const stats = fs.statSync(tempFilePath);
  console.log(`\nTemporary file verified on disk:`);
  console.log(`Path: ${tempFilePath}`);
  console.log(`Saved Size: ${stats.size} bytes`);

  // Remove temporary file immediately
  fs.unlinkSync(tempFilePath);
  const existsAfterDelete = fs.existsSync(tempFilePath);
  console.log(`Cleaned up temp file: ${!existsAfterDelete ? 'SUCCESS (removed)' : 'FAILED (file still exists)'}`);

  return {
    success: true,
    mimeType: result.mimeType,
    byteSize: result.buffer.length,
    model: result.model,
    durationMs,
  };
}

if (require.main === module) {
  checkCloudflareHealth()
    .then((res) => {
      if (!res.success && !res.skipped) {
        process.exit(1);
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('Fatal error running health check:', err.message);
      process.exit(1);
    });
}

module.exports = { checkCloudflareHealth };
