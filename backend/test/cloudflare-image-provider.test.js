// backend/test/cloudflare-image-provider.test.js
// Regression test suite for Cloudflare Workers AI image generation provider

const test = require('node:test');
const assert = require('node:assert/strict');

const { validateImageBuffer } = require('../src/image-provider/image-validator');
const { generateWithCloudflare, sanitizeCloudflareError } = require('../src/image-provider/cloudflare-provider');
const { generateCakeDesignPreview, getActiveProviderName } = require('../src/image-provider/index');

const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c6360f8cf0000020101011882d9210000000049454e44ae426082',
  'hex'
);

const VALID_JPEG_BUFFER = Buffer.from(
  'ffd8ffe000104a46494600010101006000600000ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffc0000b080001000101011100ffc4001f0000010501010101010100000000000000000102030405060708090a0bffda0008010100003f007f00ffd9',
  'hex'
);

const VALID_WEBP_BUFFER = Buffer.from(
  '52494646240000005745425056503820180000003001009d012a01000100003425a400037000fe000000',
  'hex'
);

test('validateImageBuffer correctly identifies genuine image types and rejects invalid payloads', () => {
  const png = validateImageBuffer(VALID_PNG_BUFFER);
  assert.equal(png.isValid, true);
  assert.equal(png.mimeType, 'image/png');
  assert.equal(png.extension, 'png');

  const jpeg = validateImageBuffer(VALID_JPEG_BUFFER);
  assert.equal(jpeg.isValid, true);
  assert.equal(jpeg.mimeType, 'image/jpeg');
  assert.equal(jpeg.extension, 'jpg');

  const webp = validateImageBuffer(VALID_WEBP_BUFFER);
  assert.equal(webp.isValid, true);
  assert.equal(webp.mimeType, 'image/webp');
  assert.equal(webp.extension, 'webp');

  const html = validateImageBuffer(Buffer.from('<!DOCTYPE html><html><body>Error</body></html>'));
  assert.equal(html.isValid, false);
  assert.ok(html.reason);

  const empty = validateImageBuffer(Buffer.alloc(0));
  assert.equal(empty.isValid, false);
});

test('sanitizeCloudflareError strictly redacts tokens, account IDs, and Bearer strings', () => {
  const token = 'secret-token-12345';
  const accountId = 'account-id-67890';
  const rawMsg = `Failed with token ${token} on account ${accountId} (Bearer ${token}) at /accounts/${accountId}/ai/run`;

  const sanitized = sanitizeCloudflareError(rawMsg, token, accountId);
  assert.equal(sanitized.includes(token), false);
  assert.equal(sanitized.includes(accountId), false);
  assert.ok(sanitized.includes('[REDACTED_API_TOKEN]'));
  assert.ok(sanitized.includes('[REDACTED_ACCOUNT_ID]'));
  assert.ok(sanitized.includes('Bearer [REDACTED]'));
});

test('generateWithCloudflare handles binary image responses with truthful metadata', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account-id';
  process.env.CLOUDFLARE_API_TOKEN = 'test-api-token';
  process.env.CLOUDFLARE_IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell';

  let capturedUrl = '';
  let capturedAuth = '';
  let capturedBody = null;

  global.fetch = async (url, options) => {
    capturedUrl = url;
    capturedAuth = options.headers.Authorization;
    capturedBody = JSON.parse(options.body);

    return new Response(VALID_JPEG_BUFFER, {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });
  };

  try {
    const result = await generateWithCloudflare({ prompt: 'A magnificent wedding cake' });

    assert.equal(result.success, true);
    assert.equal(result.provider, 'cloudflare-workers-ai');
    assert.equal(result.model, '@cf/black-forest-labs/flux-1-schnell');
    assert.equal(result.mimeType, 'image/jpeg');
    assert.equal(result.extension, 'jpg');
    assert.ok(result.buffer.length > 0);

    assert.ok(capturedUrl.includes('test-account-id'));
    assert.ok(capturedUrl.includes('@cf/black-forest-labs/flux-1-schnell'));
    assert.equal(capturedAuth, 'Bearer test-api-token');
    assert.equal(capturedBody.prompt, 'A magnificent wedding cake');
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateWithCloudflare handles JSON base64 responses safely', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account-id';
  process.env.CLOUDFLARE_API_TOKEN = 'test-api-token';

  const base64Png = VALID_PNG_BUFFER.toString('base64');

  global.fetch = async () => {
    return new Response(
      JSON.stringify({
        result: { image: base64Png },
        success: true,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  try {
    const result = await generateWithCloudflare({ prompt: 'A birthday rosette cake' });

    assert.equal(result.success, true);
    assert.equal(result.provider, 'cloudflare-workers-ai');
    assert.equal(result.mimeType, 'image/png');
    assert.equal(result.extension, 'png');
    assert.equal(result.buffer.equals(VALID_PNG_BUFFER), true);
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateWithCloudflare rejects invalid/non-image response with invalid_response', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-account-id';
  process.env.CLOUDFLARE_API_TOKEN = 'test-api-token';

  global.fetch = async () => {
    return new Response('Not an image but plain text error body', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  };

  try {
    const result = await generateWithCloudflare({ prompt: 'Test cake' });

    assert.equal(result.success, false);
    assert.equal(result.errorCategory, 'invalid_response');
    assert.ok(result.errorMessage.includes('failed image validation'));
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateWithCloudflare maps HTTP 401/403 to configuration_error and redacts credentials', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  const secretToken = 'super-secret-token-xyz';
  process.env.CLOUDFLARE_ACCOUNT_ID = 'acc-123';
  process.env.CLOUDFLARE_API_TOKEN = secretToken;

  global.fetch = async () => {
    return new Response(
      JSON.stringify({ success: false, errors: [{ code: 10000, message: `Authentication error with ${secretToken}` }] }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  try {
    const result = await generateWithCloudflare({ prompt: 'Test cake' });

    assert.equal(result.success, false);
    assert.equal(result.errorCategory, 'configuration_error');
    assert.equal(result.errorMessage.includes(secretToken), false);
    assert.ok(result.errorMessage.includes('[REDACTED_API_TOKEN]'));
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateWithCloudflare maps HTTP 429 to rate_limited or quota_exhausted', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.CLOUDFLARE_ACCOUNT_ID = 'acc-123';
  process.env.CLOUDFLARE_API_TOKEN = 'token-123';

  // 1. Rate limited without quota wording
  global.fetch = async () => {
    return new Response('Too many requests per minute', { status: 429 });
  };

  try {
    const resultRate = await generateWithCloudflare({ prompt: 'Test cake' });
    assert.equal(resultRate.success, false);
    assert.equal(resultRate.errorCategory, 'rate_limited');

    // 2. Rate limited with quota exhaustion wording
    global.fetch = async () => {
      return new Response('Account daily quota exceeded', { status: 429 });
    };

    const resultQuota = await generateWithCloudflare({ prompt: 'Test cake' });
    assert.equal(resultQuota.success, false);
    assert.equal(resultQuota.errorCategory, 'quota_exhausted');
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateWithCloudflare maps HTTP 500/503 to provider_unavailable', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.CLOUDFLARE_ACCOUNT_ID = 'acc-123';
  process.env.CLOUDFLARE_API_TOKEN = 'token-123';

  global.fetch = async () => {
    return new Response('Cloudflare edge worker timeout', { status: 504 });
  };

  try {
    const result = await generateWithCloudflare({ prompt: 'Test cake' });
    assert.equal(result.success, false);
    assert.equal(result.errorCategory, 'provider_unavailable');
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateWithCloudflare reports configuration_error when credentials are missing', async () => {
  const originalEnv = { ...process.env };
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;

  try {
    const result = await generateWithCloudflare({ prompt: 'Test cake' });
    assert.equal(result.success, false);
    assert.equal(result.errorCategory, 'configuration_error');
    assert.ok(result.errorMessage.includes('not configured'));
  } finally {
    process.env = originalEnv;
  }
});

test('generateCakeDesignPreview full pipeline with Cloudflare records truthful metadata and ready status', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.IMAGE_PROVIDER = 'cloudflare';
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-acc';
  process.env.CLOUDFLARE_API_TOKEN = 'test-tok';
  process.env.CLOUDFLARE_IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell';

  global.fetch = async () => {
    return new Response(VALID_JPEG_BUFFER, {
      status: 200,
      headers: { 'Content-Type': 'image/jpeg' },
    });
  };

  const queries = [];
  const mockPool = {
    query: async (sql, params) => {
      queries.push({ sql, params });
      return { rows: [] };
    },
  };

  const sampleSpec = {
    schemaVersion: 2,
    name: 'Strawberry Cloud',
    weightKg: 1.5,
    tiers: [
      {
        id: 't1',
        shape: 'shape-round',
        diameter: 8,
        height: 0.55,
        spongeFlavorId: 'vanilla',
        frosting: { typeId: 'buttercream', color: '#ffccd5' },
      },
    ],
    decorations: [],
    texts: [],
  };

  try {
    const result = await generateCakeDesignPreview({
      designId: 42,
      specification: sampleSpec,
      pool: mockPool,
    });

    // Verify DB generating query explicitly clears preview_error_category to NULL
    const startQuery = queries.find((q) => q.sql.includes('preview_status = \'generating\''));
    assert.ok(startQuery, 'Expected generating update query');
    assert.ok(startQuery.sql.includes('preview_error_category = NULL'));

    assert.equal(result.success, true);
    assert.equal(result.previewStatus, 'ready');
    assert.equal(result.preview_status, 'ready');
    assert.equal(result.provider, 'cloudflare-workers-ai');
    assert.equal(result.model, '@cf/black-forest-labs/flux-1-schnell');
    assert.ok(result.previewImageUrl.startsWith('/generated-previews/cake-preview-42-'));
    assert.equal(result.preview_image_url, result.previewImageUrl);
    assert.equal(result.designId, 42);
    assert.ok(result.previewGeneratedAt);
    assert.equal(result.preview_generated_at, result.previewGeneratedAt);
    assert.equal(result.previewMetadata.provider, 'cloudflare-workers-ai');
    assert.equal(result.isRealAiImage, true);

    // Verify DB update recorded truthful metadata
    const updateDesign = queries.find((q) => q.sql.includes('UPDATE cake_designs') && q.sql.includes('preview_status = \'ready\''));
    assert.ok(updateDesign, 'Expected ready update to cake_designs');
    const metadataParam = JSON.parse(updateDesign.params[3]);
    assert.equal(metadataParam.provider, 'cloudflare-workers-ai');
    assert.equal(metadataParam.model, '@cf/black-forest-labs/flux-1-schnell');
    assert.notEqual(metadataParam.provider, 'gemini');
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});

test('generateCakeDesignPreview strictly isolates providers: Cloudflare failure does NOT invoke Gemini', async () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  process.env.IMAGE_PROVIDER = 'cloudflare';
  process.env.CLOUDFLARE_ACCOUNT_ID = 'test-acc';
  process.env.CLOUDFLARE_API_TOKEN = 'test-tok';
  process.env.GEMINI_API_KEY = 'fake-gemini-key';

  let cloudflareCalls = 0;

  global.fetch = async () => {
    cloudflareCalls++;
    return new Response('Rate limit reached', { status: 429 });
  };

  const queries = [];
  const mockPool = {
    query: async (sql, params) => {
      queries.push({ sql, params });
      return { rows: [] };
    },
  };

  const sampleSpec = {
    schemaVersion: 2,
    name: 'Strawberry Cloud',
    tiers: [{ id: 't1', shape: 'shape-round', diameter: 8, height: 0.55, spongeFlavorId: 'vanilla' }],
  };

  try {
    const result = await generateCakeDesignPreview({
      designId: 42,
      specification: sampleSpec,
      pool: mockPool,
    });

    assert.equal(result.success, false);
    assert.equal(result.previewStatus, 'failed');
    assert.equal(result.errorCategory, 'rate_limited');
    assert.equal(cloudflareCalls, 1);

    // Verify DB failure metadata explicitly records cloudflare-workers-ai, NOT gemini
    const failUpdate = queries.find((q) => q.sql.includes('UPDATE cake_designs') && q.sql.includes('preview_status = \'failed\''));
    assert.ok(failUpdate);
    const failMeta = JSON.parse(failUpdate.params[1]);
    assert.equal(failMeta.provider, 'cloudflare-workers-ai');
    assert.notEqual(failMeta.provider, 'gemini');
  } finally {
    global.fetch = originalFetch;
    process.env = originalEnv;
  }
});
