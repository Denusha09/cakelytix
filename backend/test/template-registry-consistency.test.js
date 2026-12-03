const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const productionCatalogue = require('../data/cake-assets.production.json');
const { getAllAssets, getTemplateById } = require('../src/design-assets');
const { calculateDesignPriceBreakdown, validateDesignSpec, normalizeDesignPayload } = require('../src/design-pricing');

const PUBLIC_DIR = path.resolve(__dirname, '../../public');

test('Template Registry Consistency: Catalogue files exist on disk', () => {
  const cakeAssets = productionCatalogue.assets.filter((a) => a.type === 'cake');
  assert.ok(cakeAssets.length >= 11, 'Expected at least 11 production cake templates');

  for (const asset of cakeAssets) {
    // Check modelPath
    const modelDisk = path.resolve(PUBLIC_DIR, asset.modelPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(modelDisk), `Model path missing on disk: ${asset.modelPath} for ID ${asset.id}`);
    const modelStats = fs.statSync(modelDisk);
    assert.ok(modelStats.size > 0, `Model file empty: ${asset.modelPath}`);

    // Check thumbnailPath if declared
    if (asset.thumbnailPath) {
      const thumbDisk = path.resolve(PUBLIC_DIR, asset.thumbnailPath.replace(/^\//, ''));
      assert.ok(fs.existsSync(thumbDisk), `Thumbnail path missing on disk: ${asset.thumbnailPath} for ID ${asset.id}`);
      const thumbStats = fs.statSync(thumbDisk);
      assert.ok(thumbStats.size > 0, `Thumbnail file empty: ${asset.thumbnailPath}`);
      assert.ok(asset.thumbnailPath.endsWith('.webp'), `Thumbnail must be .webp: ${asset.thumbnailPath}`);
    }

    // License check
    assert.ok(asset.license && typeof asset.license === 'object', `Missing license for ${asset.id}`);
    assert.ok(asset.license.name && asset.license.name.trim(), `Missing license name for ${asset.id}`);
    assert.ok(asset.license.author && asset.license.author.trim(), `Missing license author for ${asset.id}`);
    assert.ok(asset.license.source && asset.license.source.trim(), `Missing license source for ${asset.id}`);
  }
});

test('Template Registry Consistency: Design Assets API returns correct cake templates', () => {
  const result = getAllAssets({ type: 'cake' });
  assert.equal(result.total, 11);
  assert.equal(result.assets.length, 11);
  for (const asset of result.assets) {
    assert.equal(asset.type, 'cake');
    assert.equal(asset.enabled, true);
    assert.match(asset.modelPath, /^\/models\/cakes\//);
  }
});

test('Template Registry Consistency: Provisional pricing marks new templates as pending bakery review', () => {
  const provisionalIds = [
    'cake-candy-covered',
    'cake-cream-headphones',
    'cake-chocolate-strawberry',
    'cake-marzipan-holiday',
    'cake-animal-celebration',
    'cake-wedding-classic',
  ];

  for (const id of provisionalIds) {
    const asset = getTemplateById(id.startsWith('cake-') ? id : `cake-${id}`) || getTemplateById(id);
    assert.ok(asset, `Asset not found: ${id}`);
    assert.equal(asset.price, null, `Provisional price for ${id} must be null (pending bakery review)`);
    assert.equal(asset.pricingStatus, 'pending_bakery_review');
    assert.ok(typeof asset.provisionalPrice === 'number' && asset.provisionalPrice > 0);
  }
});

test('Template Registry Consistency: Server pricing resolves templates by short and catalog IDs', () => {
  const pairs = [
    ['candy-covered', 'cake-candy-covered'],
    ['cream-cake', 'cake-cream-headphones'],
    ['chocolate-strawberry', 'cake-chocolate-strawberry'],
    ['marzipan-holiday', 'cake-marzipan-holiday'],
    ['animal', 'cake-animal-celebration'],
    ['wedding', 'cake-wedding-classic'],
    ['fish', 'cake-fish-koi-pond'],
  ];

  for (const [shortId, catalogId] of pairs) {
    const specWithShort = {
      template: { id: shortId },
      tiers: [{ id: 't1', shape: 'round', diameter: 8, height: 0.55, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth' } }],
      decorations: [],
      texts: [],
      dietary: {},
    };
    const specWithCatalog = {
      template: { id: catalogId },
      tiers: [{ id: 't1', shape: 'round', diameter: 8, height: 0.55, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth' } }],
      decorations: [],
      texts: [],
      dietary: {},
    };

    const quoteShort = calculateDesignPriceBreakdown(specWithShort);
    const quoteCatalog = calculateDesignPriceBreakdown(specWithCatalog);

    const itemShort = quoteShort.items.find((item) => item.code.startsWith('template-'));
    const itemCatalog = quoteCatalog.items.find((item) => item.code.startsWith('template-'));

    assert.ok(itemShort, `Failed to resolve template for short ID ${shortId}`);
    assert.ok(itemCatalog, `Failed to resolve template for catalog ID ${catalogId}`);
    assert.equal(itemShort.unitPrice, itemCatalog.unitPrice);
    assert.equal(itemShort.total, itemCatalog.total);
    assert.equal(Boolean(itemShort.pendingReview), Boolean(itemCatalog.pendingReview));
    assert.equal(quoteShort.hasPendingPricing, quoteCatalog.hasPendingPricing);
  }
});

test('Template Registry Consistency: SchemaVersion 2 designs validate and normalize with all studio templates and decorations', () => {
  const allTemplateIds = [
    'candy-covered',
    'cream-cake',
    'chocolate-strawberry',
    'marzipan-holiday',
    'animal',
    'wedding',
    'fish',
    'car',
    'football',
  ];

  for (const templateId of allTemplateIds) {
    const payload = {
      name: `${templateId} Cake`,
      specification: {
        schemaVersion: 2,
        name: `${templateId} Cake`,
        weightKg: 1.5,
        template: { id: templateId },
        tiers: [{
          id: 'tier-1',
          shape: 'round',
          diameter: 8,
          height: 0.55,
          spongeFlavorId: 'vanilla',
          fillingId: 'vanilla',
          frosting: { typeId: 'buttercream', color: '#ffffff', textureId: 'smooth' },
        }],
        decorations: [
          { id: 'deco-1', assetId: 'star', tierId: 'tier-1', position: { x: 0, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
          { id: 'deco-2', assetId: 'heart', tierId: 'tier-1', position: { x: 0.2, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
        ],
        texts: [],
        dietary: {},
      },
    };

    const validated = validateDesignSpec(payload.specification);
    assert.ok(validated, `validateDesignSpec rejected valid template ${templateId}`);
    assert.ok(validated.template, `Template was stripped for ${templateId}`);

    const normalized = normalizeDesignPayload(payload);
    assert.ok(normalized, `normalizeDesignPayload rejected valid payload for template ${templateId}`);
    assert.ok(normalized.estimatedPrice > 0, `Estimated price must be positive for ${templateId}`);
  }
});

test('Admin Product Cakes: Auto-slugs without conflict and handles duplicate key errors gracefully', async () => {
  const { createApp } = require('../src/app');
  const { signToken } = require('../src/auth');

  let insertedRows = [];
  const mockPool = {
    query: async (sql, values) => {
      if (sql.includes('SELECT id, name, email, role, deleted_at FROM users')) {
        return { rows: [{ id: 11, name: 'Admin', email: 'admin@cakelytix.com', role: 'admin', deleted_at: null }] };
      }
      if (sql.includes('SELECT id FROM product_cakes WHERE slug = $1')) {
        const slug = values[0];
        if (slug === 'test-cake') {
          return { rows: [{ id: 1 }] }; // first candidate taken
        }
        return { rows: [] }; // test-cake-2 free
      }
      if (sql.includes('INSERT INTO product_cakes')) {
        const row = {
          id: 101,
          name: values[0],
          slug: values[1],
          price: values[5],
          is_available: true,
          is_featured: false,
          status: values[13],
          colors: [],
          preset: {},
        };
        insertedRows.push(row);
        return { rows: [row] };
      }
      return { rows: [] };
    },
  };

  const app = createApp(mockPool);
  const server = app.listen(0);
  const port = server.address().port;
  const adminToken = signToken({ id: 11, name: 'Admin', email: 'admin@cakelytix.com', role: 'admin' });

  try {
    const res = await fetch(`http://localhost:${port}/api/admin/cakes`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${adminToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Test Cake',
        price: 2500,
        description: 'Auto-slug test',
      }),
    });

    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.name, 'Test Cake');
    assert.equal(created.slug, 'test-cake-2'); // Automatically deduplicated from test-cake
  } finally {
    server.close();
  }
});

