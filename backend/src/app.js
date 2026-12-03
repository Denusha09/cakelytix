const express = require('express');
const cors = require('cors');
const Stripe = require('stripe');
const path = require('node:path');
const { createHash, randomBytes } = require('node:crypto');
const { computeDesignHash, buildCakeImagePrompt } = require('./cake-preview-prompt');
const { generateCakeDesignPreview } = require('./gemini-preview');
const defaultPool = require('./db');
const { authenticate, allowRoles, hashPassword, verifyPassword, signToken } = require('./auth');
const { business } = require('./config');
const { encryptPII, decryptPII } = require('./privacy');
const { registerChatbotRoutes } = require('./chatbot');
const { registerAssistantRoutes } = require('./assistant');
const { calculateDesignPriceBreakdown, normalizeDesignPayload, validateDesignSpec } = require('./design-pricing');
const { getAllAssets, getAssetById } = require('./design-assets');
const { broadcastLocationUpdate, broadcastStatusChange, broadcastRouteRerouted } = require('./realtime');
const { TRACKABLE_STATUSES, TERMINAL_STATUSES, normalizeStatus, canTransition, validateLocation, haversineMeters, pointToRouteMeters, getRoute } = require('./delivery-routing');
const { normalizeSriLankanMobile } = require('./mailer');
const {
  upload,
  CATALOG_DIR,
  GALLERY_DIR,
  PREVIEWS_DIR,
  saveCatalogImage,
  saveGalleryAdminImage,
  copyPreviewSnapshotToGallery,
  removeCatalogImageIfUnreferenced,
  removeGalleryImageIfUnreferenced,
} = require('./gallery-storage');

const validEmail = (value) => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validText = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.length <= max;
const validPhone = (value) => typeof value === 'string' && /^[+\d][\d\s().-]{6,29}$/.test(value.trim());
const credentialsValid = (v) => validEmail(v.email) && validText(v.password, 8, 72);

const REGISTER_EXACT_FIELDS = new Set(['name', 'email', 'password', 'confirmPassword', 'consent']);

function validateRegistrationPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== 5) return null;
  for (const key of keys) {
    if (!REGISTER_EXACT_FIELDS.has(key)) return null;
  }
  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
  const consent = body.consent;

  if (rawName.length < 2 || rawName.length > 100) return null;
  if (!validEmail(rawEmail)) return null;
  if (password.length < 8 || password.length > 72) return null;
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return null;
  if (password !== confirmPassword) return null;
  if (consent !== true) return null;

  return {
    name: rawName,
    email: rawEmail,
    password,
    consent,
  };
}

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

const registerValid = (v) => Boolean(validateRegistrationPayload(v));
const orderValid = (v) => Number.isInteger(Number(v.designId)) && Number(v.designId) > 0 && validText(v.deliveryAddress, 5, 500)
  && (v.destinationLatitude == null || (Number.isFinite(Number(v.destinationLatitude)) && Number(v.destinationLatitude) >= -90 && Number(v.destinationLatitude) <= 90))
  && (v.destinationLongitude == null || (Number.isFinite(Number(v.destinationLongitude)) && Number(v.destinationLongitude) >= -180 && Number(v.destinationLongitude) <= 180))
  && (v.deliveryInstructions == null || validText(v.deliveryInstructions, 0, 1000));
const designValid = (v) => Boolean(normalizeDesignPayload(v));

function designHasPendingPricing(specification) {
  return Boolean(calculateDesignPriceBreakdown(specification).hasPendingPricing);
}

const activePreviewGenerations = new Set();
const userPreviewRateLimits = new Map();

const stripeSecretKey = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET || '';
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
const stripeClient = stripeSecretKey && !stripeSecretKey.includes('placeholder') ? new Stripe(stripeSecretKey) : null;
const stripeReady = Boolean(stripeClient && stripeWebhookSecret && !stripeWebhookSecret.includes('placeholder'));
const stripeCurrency = String(process.env.STRIPE_CURRENCY || business.currency).toLowerCase();
const stripeCurrencyMultiplier = Number(process.env.STRIPE_CURRENCY_MULTIPLIER || 100);
const publicAppUrl = process.env.PUBLIC_APP_URL || process.env.CLIENT_ORIGIN?.split(',')?.[0] || 'http://localhost:5173';
const configuredStripeSuccessUrl = process.env.STRIPE_SUCCESS_URL || `${publicAppUrl}/payment-success`;
const stripeSuccessUrl = configuredStripeSuccessUrl.includes('{CHECKOUT_SESSION_ID}')
  ? configuredStripeSuccessUrl
  : `${configuredStripeSuccessUrl}${configuredStripeSuccessUrl.includes('?') ? '&' : '?'}session_id={CHECKOUT_SESSION_ID}`;
const stripeCancelUrl = process.env.STRIPE_CANCEL_URL || `${publicAppUrl}/payment-cancel`;
const mapboxPublicToken = String(process.env.MAPBOX_SERVER_TOKEN || '').trim();

function validate(check, value, res) {
  if (!check(value || {})) {
    res.status(400).json({ message: 'Invalid request' });
    return null;
  }
  return value;
}

function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function bearing(lat1, lon1, lat2, lon2) {
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const lam1 = (lon1 * Math.PI) / 180;
  const lam2 = (lon2 * Math.PI) / 180;
  const y = Math.sin(lam2 - lam1) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(lam2 - lam1);
  return Math.atan2(y, x);
}

function crossTrackDistanceMeters(pLat, pLng, startLat, startLng, endLat, endLng) {
  const R = 6371000;
  const d13 = haversineDistanceKm(startLat, startLng, pLat, pLng) * 1000;
  if (d13 === 0) return 0;
  const brng13 = bearing(startLat, startLng, pLat, pLng);
  const brng12 = bearing(startLat, startLng, endLat, endLng);
  const xt = Math.asin(Math.sin(d13 / R) * Math.sin(brng13 - brng12)) * R;
  return Math.abs(xt);
}

async function queueUserNotification(pool, userId, template, payload = {}) {
  const contact = await pool.query('SELECT email, phone FROM users WHERE id=$1 AND deleted_at IS NULL', [userId]);
  const recipient = contact.rows[0] || {};
  await pool.query(
    `INSERT INTO notification_outbox (user_id,channel,recipient,template,payload)
     SELECT $1::BIGINT,'email',$2::TEXT,$3::TEXT,$4::JSONB WHERE $2::TEXT <> ''`,
    [userId, recipient.email || '', template, JSON.stringify(payload)],
  );
  if (template === 'delivery-started') {
    await queueSmsNotification(pool, userId, template, payload, `sms:${template}:order:${payload.orderId}`);
  }
}

async function queueSmsNotification(pool, userId, template, payload = {}, dedupeKey = null) {
  const contact = await pool.query('SELECT phone FROM users WHERE id=$1 AND deleted_at IS NULL', [userId]);
  const phone = decryptPII(contact.rows[0]?.phone || '').trim();
  if (!phone) return;
  await pool.query(
    `INSERT INTO notification_outbox (user_id,channel,recipient,template,payload,dedupe_key)
     VALUES ($1,'sms',$2,$3,$4::JSONB,$5)
     ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
    [userId, phone, template, JSON.stringify(payload), dedupeKey],
  );
}

async function queueAssignedPartnerNotification(pool, orderId, template, payload = {}) {
  const assigned = await pool.query(
    `SELECT d.assigned_partner_id AS user_id
     FROM deliveries d JOIN users u ON u.id=d.assigned_partner_id
     WHERE d.order_id=$1 AND u.deleted_at IS NULL`,
    [orderId],
  );
  if (!assigned.rows[0]) return;
  await queueUserNotification(pool, assigned.rows[0].user_id, template, { orderId: Number(orderId), ...payload });
}

function stripeAmount(amount) {
  const value = Math.round(Number(amount) * stripeCurrencyMultiplier);
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error('Invalid Stripe amount');
  return value;
}

async function createStripeCheckoutSession({ orders, customerEmail, userId, batchId, cartSignature, idempotencyKey, stripe }) {
  if (!stripe) throw new Error('Stripe test checkout is not configured');
  return stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: customerEmail || undefined,
    line_items: orders.map((order) => ({
      price_data: {
        currency: stripeCurrency,
        product_data: { name: String(order.cake_name).slice(0, 120) },
        unit_amount: stripeAmount(order.amount),
      },
      quantity: 1,
    })),
    metadata: {
      user_id: String(userId),
      batch_id: String(batchId),
      cart_signature: cartSignature,
    },
    success_url: stripeSuccessUrl,
    cancel_url: stripeCancelUrl,
  }, { idempotencyKey });
}

function logStripeCheckoutError(error) {
  console.error('Stripe checkout request failed:', {
    type: error?.type,
    code: error?.code,
    statusCode: error?.statusCode,
    message: error?.message,
  });
}

function stripeCheckoutFailureDetail(error) {
  const message = String(error?.message || '');
  if (/fetch failed|ECONNRESET|ENOTFOUND|ETIMEDOUT|ECONNREFUSED|network/i.test(message)) {
    return 'Stripe network request failed';
  }
  if (error?.type || error?.code) {
    return [error.type, error.code].filter(Boolean).join(': ');
  }
  return 'Stripe rejected the checkout request';
}

function checkoutPersistenceFailureDetail(error) {
  if (error?.code === '42P01') return `Missing database relation: ${error.table || 'unknown'}`;
  if (error?.code) return `Database error ${error.code}`;
  return 'Checkout persistence failed';
}

async function settleStripeCheckout(client, session, userId = null) {
  if (!session || typeof session !== 'object') {
    throw new Error('Invalid Stripe session payload');
  }
  const params = [session.id];
  const ownerClause = userId == null ? '' : ` AND cb.user_id=$${params.push(userId)}`;
  const checkout = await client.query(
    `SELECT cb.id,cb.user_id,cb.payment_id,cb.status,cb.amount,cb.currency,p.status AS payment_status
     FROM checkout_batches cb
     JOIN payments p ON p.id=cb.payment_id
     WHERE cb.checkout_session_id=$1 AND cb.provider='stripe'${ownerClause}
     FOR UPDATE`,
    params,
  );
  if (!checkout.rows.length) {
    throw new Error(`Stripe session ${session.id} is not linked to an order batch`);
  }
  const batch = checkout.rows[0];

  if (session.payment_status !== 'paid') {
    throw new Error(`Stripe session payment_status is not paid (was ${session.payment_status})`);
  }

  const metaBatchId = session.metadata?.batch_id;
  const metaUserId = session.metadata?.user_id;
  if (!metaBatchId || !metaUserId) {
    throw new Error('Stripe session is missing required metadata (batch_id and user_id)');
  }
  if (String(metaBatchId) !== String(batch.id)) {
    throw new Error(`Stripe session batch ID mismatch: expected ${batch.id}, got ${metaBatchId}`);
  }
  if (String(metaUserId) !== String(batch.user_id)) {
    throw new Error(`Stripe session user ID mismatch: expected ${batch.user_id}, got ${metaUserId}`);
  }

  const expectedAmount = Math.round(Number(batch.amount) * stripeCurrencyMultiplier);
  if (session.amount_total !== expectedAmount) {
    throw new Error(`Stripe session amount mismatch: expected ${expectedAmount}, got ${session.amount_total}`);
  }
  if (String(session.currency || '').toLowerCase() !== String(batch.currency || stripeCurrency).toLowerCase()) {
    throw new Error(`Stripe session currency mismatch: expected ${batch.currency}, got ${session.currency}`);
  }

  const orders = await client.query(
    `SELECT cbo.order_id,o.user_id,o.design_id,o.status,o.payment_status
     FROM checkout_batch_orders cbo JOIN orders o ON o.id=cbo.order_id
     WHERE cbo.checkout_batch_id=$1 AND o.user_id=$2
     ORDER BY cbo.order_id FOR UPDATE`,
    [batch.id, batch.user_id],
  );
  const orderIds = orders.rows.map((row) => row.order_id);
  if (!orderIds.length) {
    throw new Error(`No orders associated with checkout batch ${batch.id}`);
  }
  for (const o of orders.rows) {
    if (o.status === 'Cancelled' || o.payment_status === 'Refunded') {
      throw new Error(`Order ${o.order_id} is in an invalid state: ${o.status}/${o.payment_status}`);
    }
  }

  const wasPaid = batch.status === 'Paid';
  if (wasPaid) {
    return { status: 'Paid', orderIds: orderIds.map(Number), duplicate: true };
  }

  const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : null;
  await client.query(
    `UPDATE payments SET status='Paid',payment_intent_id=COALESCE($1,payment_intent_id),paid_at=COALESCE(paid_at,NOW()),updated_at=NOW()
     WHERE id=$2 AND provider='stripe' AND status <> 'Paid'`,
    [paymentIntentId, batch.payment_id],
  );
  await client.query(
    `UPDATE checkout_batches SET status='Paid',paid_at=COALESCE(paid_at,NOW()),updated_at=NOW()
     WHERE id=$1 AND status <> 'Paid'`,
    [batch.id],
  );
  await client.query("UPDATE orders SET payment_status='Paid',updated_at=NOW() WHERE id=ANY($1::BIGINT[]) AND payment_status <> 'Paid'", [orderIds]);
  await client.query(
    `DELETE FROM cart_items ci USING checkout_batch_orders cbo
     WHERE cbo.checkout_batch_id=$1 AND ci.user_id=$2 AND ci.design_id=cbo.design_id`,
    [batch.id, batch.user_id],
  );
  for (const orderId of orderIds) {
    await queueSmsNotification(
      client,
      batch.user_id,
      'payment-confirmed',
      { orderId: Number(orderId), orderIds: orderIds.map(Number) },
      `sms:payment-confirmed:order:${orderId}`,
    );
  }
  return { status: 'Paid', orderIds: orderIds.map(Number) };
}

async function getStripeSessionStatus(pool, sessionId, userId, stripe = stripeClient, ready = stripeReady) {
  const result = await pool.query(
    `SELECT cb.id,cb.status AS checkout_status,p.status AS payment_status,cbo.order_id,o.payment_status AS order_payment_status
     FROM checkout_batches cb
     JOIN checkout_batch_orders cbo ON cbo.checkout_batch_id=cb.id
     JOIN orders o ON o.id=cbo.order_id
     LEFT JOIN payments p ON p.id=cb.payment_id
     WHERE cb.checkout_session_id=$1 AND cb.provider='stripe' AND cb.user_id=$2 ORDER BY cbo.order_id`,
    [sessionId, userId],
  );
  if (!result.rows.length) return null;
  if (result.rows.some((row) => row.checkout_status === 'Pending' || row.payment_status === 'Pending') && ready) {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.status === 'complete' && session.payment_status === 'paid') {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const settled = await settleStripeCheckout(client, session, userId);
        await client.query('COMMIT');
        if (settled) return settled;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }
  }
  return {
    status: result.rows.every((row) => row.checkout_status === 'Paid' || row.payment_status === 'Paid') ? 'Paid' : result.rows.some((row) => row.checkout_status === 'Failed' || row.payment_status === 'Failed') ? 'Failed' : 'Pending',
    orderIds: result.rows.map((row) => Number(row.order_id)),
  };
}

function createApp(pool = defaultPool, options = {}) {
  const activeStripeClient = options.stripeClient || stripeClient;
  const activeStripeWebhookSecret = options.stripeWebhookSecret || stripeWebhookSecret;
  const activeStripeReady = options.stripeReady ?? Boolean(activeStripeClient && activeStripeWebhookSecret && !activeStripeWebhookSecret.includes('placeholder'));
  const app = express();
  app.disable('x-powered-by');
  app.use((req, _res, next) => {
    req.pool = pool;
    next();
  });
  if (options.onRequest) {
    app.use(options.onRequest);
  }
  app.param('id', (req, res, next, id) => {
    const parsed = parsePositiveInt(id);
    if (!parsed) return res.status(400).json({ message: 'Invalid ID' });
    req.params.id = String(parsed);
    next();
  });
  app.param('orderId', (req, res, next, orderId) => {
    const parsed = parsePositiveInt(orderId);
    if (!parsed) return res.status(400).json({ message: 'Invalid order ID' });
    req.params.orderId = String(parsed);
    next();
  });
  app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || ['http://localhost:5173'] }));
  app.use(express.json({
    limit: '500kb',
    verify: (req, _res, buffer) => {
      if (req.originalUrl === '/api/payments/stripe/webhook') req.rawBody = buffer;
    },
  }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.get('/generated-previews/:filename', authenticate, async (req, res, next) => {
    try {
      const filename = path.basename(req.params.filename);
      if (!/^cake-preview-[\w-]+-\d+-[a-f0-9]+\.(jpg|jpeg|png|webp|svg)$/i.test(filename)) {
        return res.status(400).json({ message: 'Invalid preview image filename' });
      }
      const previewsBaseDir = path.resolve(__dirname, '..', 'public', 'generated-previews');
      const safePath = path.resolve(previewsBaseDir, filename);
      if (!safePath.startsWith(previewsBaseDir)) {
        return res.status(400).json({ message: 'Invalid file path' });
      }
      const fs = require('node:fs');
      if (!fs.existsSync(safePath)) {
        return res.status(404).json({ message: 'Preview image not found' });
      }

      // Verify customer ownership of the design linked to this preview
      const result = await pool.query(
        'SELECT user_id FROM cake_designs WHERE preview_image_url LIKE $1',
        [`%${filename}`]
      );
      if (result.rows[0] && result.rows[0].user_id !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
        return res.status(403).json({ message: 'You do not have permission to view another customer’s private preview image' });
      }

      res.sendFile(safePath);
    } catch (error) { next(error); }
  });

  app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
    if (!activeStripeReady) return res.status(503).json({ message: 'Stripe webhook is not configured' });
    const signature = req.headers['stripe-signature'];
    let event;
    try {
      event = activeStripeClient.webhooks.constructEvent(req.rawBody || req.body, signature, activeStripeWebhookSecret);
    } catch (error) {
      return res.status(400).json({ message: 'Invalid Stripe webhook signature' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const inserted = await client.query(
        `INSERT INTO stripe_webhook_events (stripe_event_id,event_type) VALUES ($1,$2)
         ON CONFLICT (stripe_event_id) DO NOTHING RETURNING id`,
        [event.id, event.type],
      );
      if (!inserted.rows.length) {
        await client.query('COMMIT');
        return res.json({ received: true, duplicate: true });
      }

      const session = event.data.object;
      if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
        if (session.payment_status !== 'paid' && event.type === 'checkout.session.completed') {
          await client.query('COMMIT');
          return res.json({ received: true, pending: true });
        }
        const settled = await settleStripeCheckout(client, session);
        if (!settled?.orderIds.length) {
          await client.query('ROLLBACK');
          return res.status(404).json({ message: 'Stripe session is not linked to an order' });
        }
      } else if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
        await client.query("UPDATE checkout_batches SET status='Failed',updated_at=NOW() WHERE checkout_session_id=$1 AND provider='stripe' AND status='Pending'", [session.id]);
        await client.query(
          `UPDATE payments p SET status='Failed',updated_at=NOW()
           FROM checkout_batches cb
           WHERE cb.payment_id=p.id AND cb.checkout_session_id=$1 AND cb.provider='stripe' AND p.status='Pending'`,
          [session.id],
        );
      }

      await client.query('COMMIT');
      return res.json({ received: true });
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Stripe webhook processing failed:', error.message);
      return res.status(500).json({ message: 'Stripe webhook processing failed' });
    } finally {
      client.release();
    }
  });

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/business', (_req, res) => res.json(business));
  app.get('/api/public-config', (_req, res) => res.json({
    mapboxPublicToken: mapboxPublicToken.startsWith('pk.') ? mapboxPublicToken : null,
    stripeConfigured: activeStripeReady,
  }));
  function handleUpload(field) {
    const uploadMiddleware = upload.single(field);
    return (req, res, next) => {
      uploadMiddleware(req, res, (err) => {
        if (err) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ message: 'File size exceeds maximum limit of 5MB' });
          }
          return res.status(400).json({ message: err.message || 'File upload error' });
        }
        next();
      });
    };
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function mapProductCakeRow(row) {
    let colors = [];
    try {
      colors = Array.isArray(row.colors) ? row.colors : (typeof row.colors === 'string' ? JSON.parse(row.colors) : []);
    } catch { colors = []; }

    let preset = {};
    try {
      preset = row.preset && typeof row.preset === 'object' ? row.preset : (typeof row.preset === 'string' ? JSON.parse(row.preset) : {});
    } catch { preset = {}; }

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description || '',
      category: row.category,
      occasion: row.occasion,
      price: Number(row.price),
      serves: row.serves || '',
      tag: row.tag || '',
      image_url: row.image_url || null,
      imageUrl: row.image_url || null,
      image: row.image_url || null,
      thumbnail_url: row.thumbnail_url || null,
      colors,
      preset,
      is_available: row.is_available,
      is_featured: row.is_featured,
      status: row.status,
      display_order: row.display_order,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  // ==========================================
  // PUBLIC CAKE CATALOGUE & IMAGES
  // ==========================================

  app.get('/api/cakes', async (req, res, next) => {
    try {
      const isFeaturedParam = req.query.featured === 'true' || req.query.featured === '1';
      const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : null;
      const occasionParam = typeof req.query.occasion === 'string' ? req.query.occasion.trim() : null;
      const searchParam = typeof req.query.search === 'string' ? req.query.search.trim() : null;
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

      if (isFeaturedParam) {
        const query = `
          SELECT * FROM product_cakes
          WHERE status = 'published' AND deleted_at IS NULL AND is_available = TRUE AND is_featured = TRUE
            AND image_url IS NOT NULL AND TRIM(image_url) <> ''
          ORDER BY display_order ASC, created_at DESC
          LIMIT $1
        `;
        const result = await pool.query(query, [limit]);
        return res.json(result.rows.map(mapProductCakeRow));
      }

      const conditions = ["status = 'published'", "deleted_at IS NULL", "is_available = TRUE"];
      const values = [];

      if (categoryParam) {
        values.push(categoryParam);
        conditions.push(`category = $${values.length}`);
      }
      if (occasionParam) {
        values.push(occasionParam);
        conditions.push(`occasion = $${values.length}`);
      }
      if (searchParam) {
        values.push(`%${searchParam}%`);
        conditions.push(`(name ILIKE $${values.length} OR description ILIKE $${values.length} OR tag ILIKE $${values.length})`);
      }

      values.push(limit);
      const query = `
        SELECT * FROM product_cakes
        WHERE ${conditions.join(' AND ')}
        ORDER BY display_order ASC, created_at DESC
        LIMIT $${values.length}
      `;
      const result = await pool.query(query, values);
      res.json(result.rows.map(mapProductCakeRow));
    } catch (error) { next(error); }
  });

  app.get('/api/catalog/images/:filename', async (req, res, next) => {
    try {
      const rawFilename = req.params.filename;
      if (!rawFilename || rawFilename !== path.basename(rawFilename) || !/^[a-zA-Z0-9_.-]+$/.test(rawFilename)) {
        return res.status(400).json({ message: 'Invalid image filename' });
      }
      const safePath = path.resolve(CATALOG_DIR, rawFilename);
      if (!safePath.startsWith(CATALOG_DIR)) {
        return res.status(400).json({ message: 'Invalid file path' });
      }

      const result = await pool.query(
        'SELECT id, status, is_available, deleted_at FROM product_cakes WHERE (image_url LIKE $1 OR image_url = $2) AND deleted_at IS NULL AND status <> $3',
        [`%${rawFilename}%`, `/api/catalog/images/${rawFilename}`, 'archived']
      );

      const isEligible = result.rows.some(r => r.status === 'published' && r.is_available && !r.deleted_at);
      if (!isEligible) {
        const hasDraft = result.rows.some(r => r.status === 'draft' && !r.deleted_at);
        if (!hasDraft) {
          return res.status(404).json({ message: 'Image not found or not published' });
        }
        let isAdmin = false;
        try {
          const authHeader = req.headers.authorization?.replace(/^Bearer\s+/i, '');
          if (authHeader) {
            const { readToken } = require('./auth');
            const payload = readToken(authHeader);
            const userRes = await pool.query('SELECT role FROM users WHERE id=$1 AND deleted_at IS NULL', [payload.id]);
            if (userRes.rows[0]?.role === 'admin') {
              isAdmin = true;
            }
          }
        } catch {}
        if (!isAdmin) {
          return res.status(404).json({ message: 'Image not found or not published' });
        }
      }

      const fs = require('node:fs');
      if (!fs.existsSync(safePath)) {
        return res.status(404).json({ message: 'Image file not found' });
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      const ext = path.extname(safePath).toLowerCase().replace('.', '');
      const contentType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.sendFile(safePath);
    } catch (error) { next(error); }
  });

  // ==========================================
  // PUBLIC CAKE INSPIRATION GALLERY & IMAGES
  // ==========================================

  app.get('/api/gallery/cakes', async (req, res, next) => {
    try {
      const occasionParam = typeof req.query.occasion === 'string' ? req.query.occasion.trim() : null;
      const featuredParam = req.query.featured === 'true' || req.query.featured === '1';
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);

      const conditions = ["status = 'published'", "deleted_at IS NULL"];
      const values = [];

      if (featuredParam) {
        conditions.push("featured = TRUE");
      }
      if (occasionParam) {
        values.push(occasionParam);
        conditions.push(`occasion = $${values.length}`);
      }

      values.push(limit);
      const query = `
        SELECT id, source_type, title, category, occasion, short_description, image_url, thumbnail_url,
               design_id, featured, display_order, published_at, created_at
        FROM cake_gallery_items
        WHERE ${conditions.join(' AND ')}
        ORDER BY featured DESC, display_order ASC, published_at DESC NULLS LAST, created_at DESC
        LIMIT $${values.length}
      `;

      const result = await pool.query(query, values);
      const items = result.rows.map((row) => ({
        id: row.id,
        sourceType: row.source_type,
        source_type: row.source_type,
        title: row.title,
        category: row.category,
        occasion: row.occasion,
        description: row.short_description,
        short_description: row.short_description,
        imageUrl: row.image_url,
        image_url: row.image_url,
        thumbnailUrl: row.thumbnail_url || row.image_url,
        thumbnail_url: row.thumbnail_url || row.image_url,
        designId: row.design_id,
        featured: row.featured,
        displayOrder: row.display_order,
        publishedAt: row.published_at,
        attribution: row.source_type === 'customer_design' ? 'Customer Creation' : 'Cakelytix Design',
      }));

      res.json(items);
    } catch (error) { next(error); }
  });

  app.get('/api/gallery/images/:filename', async (req, res, next) => {
    try {
      const rawFilename = req.params.filename;
      if (!rawFilename || rawFilename !== path.basename(rawFilename) || !/^[a-zA-Z0-9_.-]+$/.test(rawFilename)) {
        return res.status(400).json({ message: 'Invalid image filename' });
      }
      const safePath = path.resolve(GALLERY_DIR, rawFilename);
      if (!safePath.startsWith(GALLERY_DIR)) {
        return res.status(400).json({ message: 'Invalid file path' });
      }

      const result = await pool.query(
        'SELECT id, status, deleted_at FROM cake_gallery_items WHERE image_url LIKE $1 OR image_url = $2',
        [`%${rawFilename}`, `/api/gallery/images/${rawFilename}`]
      );

      const isPublished = result.rows.some(r => r.status === 'published' && !r.deleted_at);
      if (!isPublished) {
        let isAdmin = false;
        try {
          const authHeader = req.headers.authorization?.replace(/^Bearer\s+/i, '');
          if (authHeader) {
            const { readToken } = require('./auth');
            const payload = readToken(authHeader);
            const userRes = await pool.query('SELECT role FROM users WHERE id=$1 AND deleted_at IS NULL', [payload.id]);
            if (userRes.rows[0]?.role === 'admin') {
              isAdmin = true;
            }
          }
        } catch {}
        if (!isAdmin) {
          return res.status(404).json({ message: 'Gallery image not found or not published' });
        }
      }

      const fs = require('node:fs');
      if (!fs.existsSync(safePath)) {
        return res.status(404).json({ message: 'Gallery image file not found' });
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(safePath);
    } catch (error) { next(error); }
  });

  // ==========================================
  // CUSTOMER GALLERY SUBMISSIONS
  // ==========================================

  app.post('/api/customer/gallery/submit', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const { designId, consentToFeature, caption } = req.body || {};
      const parsedDesignId = parsePositiveInt(designId);
      if (!parsedDesignId) {
        return res.status(400).json({ message: 'Valid design ID is required' });
      }
      if (consentToFeature !== true) {
        return res.status(400).json({ message: 'Consent to feature this design in the public gallery is required' });
      }

      const designRes = await pool.query(
        'SELECT id, user_id, name, specification, design_hash, preview_status, preview_image_url FROM cake_designs WHERE id = $1 AND user_id = $2',
        [parsedDesignId, req.user.id]
      );
      const design = designRes.rows[0];
      if (!design) {
        return res.status(404).json({ message: 'Saved design not found' });
      }

      if (design.preview_status !== 'ready' || !design.preview_image_url) {
        return res.status(400).json({ message: 'A generated 2D preview is required before submitting to the gallery' });
      }

      const currentHash = computeDesignHash(design.specification);
      if (design.design_hash && design.design_hash !== currentHash) {
        return res.status(400).json({ message: 'Design has been modified since the preview was generated. Please regenerate your preview before submitting.' });
      }

      const previewFilename = path.basename(design.preview_image_url);
      const previewPath = path.resolve(__dirname, '..', 'public', 'generated-previews', previewFilename);
      const fs = require('node:fs');
      if (!fs.existsSync(previewPath)) {
        return res.status(400).json({ message: 'Generated preview image file is missing. Please regenerate your preview.' });
      }

      const existingRes = await pool.query(
        'SELECT id, status FROM cake_gallery_items WHERE design_id = $1 AND deleted_at IS NULL',
        [parsedDesignId]
      );
      const existing = existingRes.rows[0];
      if (existing && ['submitted', 'approved', 'published'].includes(existing.status)) {
        return res.status(409).json({ message: 'This design has already been submitted to the gallery' });
      }

      const spec = design.specification || {};
      const occasion = typeof spec.occasion === 'string' ? spec.occasion : 'celebration';
      const category = typeof spec.shape === 'string' ? spec.shape : 'custom';
      const safeCaption = typeof caption === 'string' ? caption.trim().slice(0, 300) : '';

      let createdItem;
      if (existing && ['withdrawn', 'rejected', 'unpublished'].includes(existing.status)) {
        const updateRes = await pool.query(
          `UPDATE cake_gallery_items
           SET status = 'submitted',
               customer_consent_at = NOW(),
               submitted_at = NOW(),
               short_description = $1,
               image_url = $2,
               occasion = $3,
               category = $4,
               rejection_reason = NULL,
               reviewed_at = NULL,
               reviewed_by_user_id = NULL,
               updated_at = NOW()
           WHERE id = $5
           RETURNING *`,
          [safeCaption, design.preview_image_url, occasion, category, existing.id]
        );
        createdItem = updateRes.rows[0];
      } else {
        const insertRes = await pool.query(
          `INSERT INTO cake_gallery_items (
             source_type, design_id, submitted_by_user_id, title, category, occasion,
             short_description, image_url, status, customer_consent_at, submitted_at
           ) VALUES (
             'customer_design', $1, $2, $3, $4, $5, $6, $7, 'submitted', NOW(), NOW()
           ) RETURNING *`,
          [
            parsedDesignId,
            req.user.id,
            design.name || 'Customer Design',
            category,
            occasion,
            safeCaption,
            design.preview_image_url,
          ]
        );
        createdItem = insertRes.rows[0];
      }

      res.status(201).json(createdItem);
    } catch (error) { next(error); }
  });

  app.get('/api/customer/gallery/submissions', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT g.*, d.name AS design_name
         FROM cake_gallery_items g
         LEFT JOIN cake_designs d ON d.id = g.design_id
         WHERE g.submitted_by_user_id = $1 AND g.deleted_at IS NULL
         ORDER BY g.created_at DESC`,
        [req.user.id]
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.post('/api/customer/gallery/:id/withdraw', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const submissionId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM cake_gallery_items WHERE id = $1 AND submitted_by_user_id = $2 AND deleted_at IS NULL',
        [submissionId, req.user.id]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Gallery submission not found' });
      }
      if (existing.rows[0].status === 'withdrawn') {
        return res.status(400).json({ message: 'Submission is already withdrawn' });
      }

      const result = await pool.query(
        `UPDATE cake_gallery_items
         SET status = 'withdrawn', updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [submissionId]
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  // ==========================================
  // ADMIN PRODUCT CAKE MANAGEMENT (ADMIN-ONLY)
  // ==========================================

  app.get('/api/admin/cakes', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const statusParam = req.query.status;
      let query = 'SELECT * FROM product_cakes WHERE deleted_at IS NULL';
      const values = [];
      if (statusParam && ['draft', 'published', 'archived'].includes(statusParam)) {
        values.push(statusParam);
        query += ` AND status = $${values.length}`;
      }
      query += ' ORDER BY display_order ASC, created_at DESC';
      const result = await pool.query(query, values);
      res.json(result.rows.map(mapProductCakeRow));
    } catch (error) { next(error); }
  });

  app.post('/api/admin/cakes', authenticate, allowRoles('admin'), handleUpload('image'), async (req, res, next) => {
    try {
      const {
        name,
        price,
        description = '',
        category = 'birthday',
        occasion = 'birthday',
        serves = '10-14',
        tag = '',
        is_available = true,
        is_featured = false,
        status = 'published',
        display_order = 0,
        colors,
        preset,
      } = req.body || {};

      const trimmedName = String(name || '').trim();
      if (trimmedName.length < 2 || trimmedName.length > 120) {
        return res.status(400).json({ message: 'Cake name must be between 2 and 120 characters' });
      }

      const numPrice = Number(price);
      if (price === undefined || price === null || isNaN(numPrice) || numPrice < 0) {
        return res.status(400).json({ message: 'Price must be a non-negative number' });
      }

      let cakeSlug = req.body.slug ? slugify(req.body.slug) : slugify(trimmedName);
      if (!cakeSlug) {
        cakeSlug = `cake-${Date.now()}`;
      }

      if (req.body.slug) {
        const slugCheck = await pool.query(
          'SELECT id FROM product_cakes WHERE slug = $1 AND deleted_at IS NULL',
          [cakeSlug]
        );
        if (slugCheck.rows.length > 0) {
          return res.status(409).json({ message: 'A product cake with this slug already exists' });
        }
      } else {
        let candidate = cakeSlug;
        let counter = 1;
        while (true) {
          const check = await pool.query(
            'SELECT id FROM product_cakes WHERE slug = $1 AND deleted_at IS NULL',
            [candidate]
          );
          if (check.rows.length === 0) {
            cakeSlug = candidate;
            break;
          }
          counter += 1;
          candidate = `${cakeSlug}-${counter}`;
        }
      }

      let imageUrl = null;
      if (req.file) {
        const saved = saveCatalogImage({
          buffer: req.file.buffer,
          originalFilename: req.file.originalname,
          mimetype: req.file.mimetype,
        });
        imageUrl = saved.url;
      } else if (req.body.image_url && typeof req.body.image_url === 'string') {
        imageUrl = req.body.image_url.trim();
      }

      let parsedColors = [];
      try {
        parsedColors = Array.isArray(colors) ? colors : (typeof colors === 'string' ? JSON.parse(colors) : []);
      } catch {
        parsedColors = [];
      }

      let parsedPreset = {};
      try {
        parsedPreset = preset && typeof preset === 'object' ? preset : (typeof preset === 'string' ? JSON.parse(preset) : {});
      } catch {
        parsedPreset = {};
      }

      const parsedOrder = parseInt(display_order, 10) || 0;
      const isAvailableBool = is_available === true || is_available === 'true';
      const isFeaturedBool = is_featured === true || is_featured === 'true';
      const safeStatus = ['draft', 'published', 'archived'].includes(status) ? status : 'published';

      const result = await pool.query(
        `INSERT INTO product_cakes (
           name, slug, description, category, occasion, price, serves, tag,
           image_url, colors, preset, is_available, is_featured, status, display_order, created_by_user_id
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16
         ) RETURNING *`,
        [
          trimmedName,
          cakeSlug,
          String(description || ''),
          String(category || 'birthday'),
          String(occasion || 'birthday'),
          numPrice,
          String(serves || '10-14'),
          String(tag || ''),
          imageUrl,
          JSON.stringify(parsedColors),
          JSON.stringify(parsedPreset),
          isAvailableBool,
          isFeaturedBool,
          safeStatus,
          parsedOrder,
          req.user?.id || null,
        ]
      );

      res.status(201).json(mapProductCakeRow(result.rows[0]));
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ message: 'A product cake with this slug already exists' });
      }
      next(error);
    }
  });

  app.put('/api/admin/cakes/:id', authenticate, allowRoles('admin'), handleUpload('image'), async (req, res, next) => {
    try {
      const cakeId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM product_cakes WHERE id = $1 AND deleted_at IS NULL',
        [cakeId]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Product cake not found' });
      }

      const current = existing.rows[0];
      const body = req.body || {};

      let numPrice = current.price;
      if (body.price !== undefined) {
        numPrice = Number(body.price);
        if (isNaN(numPrice) || numPrice < 0) {
          return res.status(400).json({ message: 'Price must be a non-negative number' });
        }
      }

      let cakeSlug = current.slug;
      if (body.slug !== undefined && String(body.slug).trim()) {
        cakeSlug = slugify(body.slug);
        const slugCheck = await pool.query(
          'SELECT id FROM product_cakes WHERE slug = $1 AND id <> $2 AND deleted_at IS NULL',
          [cakeSlug, cakeId]
        );
        if (slugCheck.rows.length > 0) {
          return res.status(409).json({ message: 'A product cake with this slug already exists' });
        }
      }

      let imageUrl = current.image_url;
      let previousImageUrl = null;
      if (req.file) {
        const saved = saveCatalogImage({
          buffer: req.file.buffer,
          originalFilename: req.file.originalname,
          mimetype: req.file.mimetype,
        });
        previousImageUrl = imageUrl;
        imageUrl = saved.url;
      } else if (body.image_url !== undefined && typeof body.image_url === 'string' && body.image_url.trim()) {
        imageUrl = body.image_url.trim();
      }

      let colors = current.colors;
      if (body.colors !== undefined) {
        try {
          colors = Array.isArray(body.colors) ? body.colors : JSON.parse(body.colors);
        } catch {
          colors = current.colors;
        }
      }

      let preset = current.preset;
      if (body.preset !== undefined) {
        try {
          preset = typeof body.preset === 'object' ? body.preset : JSON.parse(body.preset);
        } catch {
          preset = current.preset;
        }
      }

      const name = body.name !== undefined ? String(body.name).trim() : current.name;
      const description = body.description !== undefined ? String(body.description) : current.description;
      const category = body.category !== undefined ? String(body.category) : current.category;
      const occasion = body.occasion !== undefined ? String(body.occasion) : current.occasion;
      const serves = body.serves !== undefined ? String(body.serves) : current.serves;
      const tag = body.tag !== undefined ? String(body.tag) : current.tag;
      const isAvailable = body.is_available !== undefined ? (body.is_available === true || body.is_available === 'true') : current.is_available;
      const isFeatured = body.is_featured !== undefined ? (body.is_featured === true || body.is_featured === 'true') : current.is_featured;
      const status = body.status !== undefined && ['draft', 'published', 'archived'].includes(body.status) ? body.status : current.status;
      const displayOrder = body.display_order !== undefined ? (parseInt(body.display_order, 10) || 0) : current.display_order;

      const result = await pool.query(
        `UPDATE product_cakes SET
           name = $1, slug = $2, description = $3, category = $4, occasion = $5, price = $6,
           serves = $7, tag = $8, image_url = $9, colors = $10, preset = $11, is_available = $12,
           is_featured = $13, status = $14, display_order = $15, updated_at = NOW()
         WHERE id = $16 RETURNING *`,
        [
          name,
          cakeSlug,
          description,
          category,
          occasion,
          numPrice,
          serves,
          tag,
          imageUrl,
          JSON.stringify(colors),
          JSON.stringify(preset),
          isAvailable,
          isFeatured,
          status,
          displayOrder,
          cakeId,
        ]
      );

      if (previousImageUrl && previousImageUrl !== imageUrl) {
        await removeCatalogImageIfUnreferenced(previousImageUrl, cakeId, pool);
      }

      res.json(mapProductCakeRow(result.rows[0]));
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({ message: 'A product cake with this slug already exists' });
      }
      next(error);
    }
  });

  app.delete('/api/admin/cakes/:id', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const cakeId = Number(req.params.id);
      const result = await pool.query(
        `UPDATE product_cakes
         SET deleted_at = NOW(),
             status = 'archived',
             slug = CONCAT(slug, '-deleted-', id, '-', EXTRACT(EPOCH FROM NOW())::bigint),
             updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
        [cakeId]
      );
      if (!result.rows[0]) {
        return res.status(404).json({ message: 'Product cake not found' });
      }
      res.json({ message: 'Product cake deleted successfully', id: cakeId });
    } catch (error) { next(error); }
  });

  // ==========================================
  // ADMIN GALLERY MODERATION (ADMIN-ONLY)
  // ==========================================

  app.get('/api/admin/gallery', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const statusParam = req.query.status;
      let query = `
        SELECT g.*,
               u.name AS submitter_name,
               u.email AS submitter_email,
               d.name AS design_name,
               d.specification AS design_specification,
               d.estimated_price AS design_estimated_price
        FROM cake_gallery_items g
        LEFT JOIN users u ON u.id = g.submitted_by_user_id
        LEFT JOIN cake_designs d ON d.id = g.design_id
        WHERE g.deleted_at IS NULL
      `;
      const values = [];
      if (statusParam && ['submitted', 'approved', 'published', 'rejected', 'withdrawn', 'unpublished'].includes(statusParam)) {
        values.push(statusParam);
        query += ` AND g.status = $${values.length}`;
      }
      query += ' ORDER BY g.created_at DESC';
      const result = await pool.query(query, values);
      res.json(result.rows.map(row => {
        let texts = [];
        if (row.design_specification && Array.isArray(row.design_specification.texts)) {
          texts = row.design_specification.texts;
        }
        return {
          ...row,
          inscriptions: texts.map(t => t.text).filter(Boolean),
        };
      }));
    } catch (error) { next(error); }
  });

  app.post('/api/admin/gallery', authenticate, allowRoles('admin'), handleUpload('image'), async (req, res, next) => {
    try {
      const { title, category = 'celebration', occasion = 'celebration', short_description = '', featured = false, display_order = 0, status = 'published' } = req.body || {};
      const trimmedTitle = String(title || '').trim();
      if (!trimmedTitle) {
        return res.status(400).json({ message: 'Title is required' });
      }
      if (!req.file) {
        return res.status(400).json({ message: 'An image file is required for gallery items' });
      }

      const saved = saveGalleryAdminImage({
        buffer: req.file.buffer,
        originalFilename: req.file.originalname,
        mimetype: req.file.mimetype,
      });

      const isFeaturedBool = featured === true || featured === 'true';
      const parsedOrder = parseInt(display_order, 10) || 0;
      const initialStatus = ['submitted', 'approved', 'published', 'draft', 'unpublished'].includes(status) ? status : 'published';
      const publishedAt = initialStatus === 'published' ? new Date() : null;

      const result = await pool.query(
        `INSERT INTO cake_gallery_items (
           source_type, created_by_admin_id, title, category, occasion,
           short_description, image_url, status, published_at, featured, display_order
         ) VALUES (
           'admin_design', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
         ) RETURNING *`,
        [
          req.user.id,
          trimmedTitle,
          category,
          occasion,
          short_description,
          saved.url,
          initialStatus,
          publishedAt,
          isFeaturedBool,
          parsedOrder,
        ]
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.put('/api/admin/gallery/:id', authenticate, allowRoles('admin'), handleUpload('image'), async (req, res, next) => {
    try {
      const itemId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM cake_gallery_items WHERE id = $1 AND deleted_at IS NULL',
        [itemId]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Gallery item not found' });
      }
      const cur = existing.rows[0];
      const body = req.body || {};

      let imageUrl = cur.image_url;
      let previousImageUrl = null;
      if (req.file) {
        const saved = saveGalleryAdminImage({
          buffer: req.file.buffer,
          originalFilename: req.file.originalname,
          mimetype: req.file.mimetype,
        });
        previousImageUrl = imageUrl;
        imageUrl = saved.url;
      } else if (body.image_url !== undefined) {
        imageUrl = body.image_url ? String(body.image_url).trim() : null;
      }

      const title = body.title !== undefined ? String(body.title).trim() : cur.title;
      if (!title) {
        return res.status(400).json({ message: 'Title is required' });
      }
      const category = body.category !== undefined ? String(body.category) : cur.category;
      const occasion = body.occasion !== undefined ? String(body.occasion) : cur.occasion;
      const short_description = body.short_description !== undefined ? String(body.short_description) : (body.description !== undefined ? String(body.description) : cur.short_description);
      const featured = body.featured !== undefined ? (body.featured === true || body.featured === 'true') : cur.featured;
      const display_order = body.display_order !== undefined ? (parseInt(body.display_order, 10) || 0) : cur.display_order;
      const status = body.status !== undefined && ['submitted', 'approved', 'published', 'rejected', 'withdrawn', 'unpublished', 'draft'].includes(body.status) ? body.status : cur.status;

      const result = await pool.query(
        `UPDATE cake_gallery_items
         SET title = $1, category = $2, occasion = $3, short_description = $4,
             image_url = $5, featured = $6, display_order = $7, status = $8, updated_at = NOW()
         WHERE id = $9 RETURNING *`,
        [title, category, occasion, short_description, imageUrl, featured, display_order, status, itemId]
      );

      if (previousImageUrl && previousImageUrl !== imageUrl) {
        await removeGalleryImageIfUnreferenced(previousImageUrl, itemId, pool);
      }

      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/admin/gallery/:id/approve', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const itemId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM cake_gallery_items WHERE id = $1 AND deleted_at IS NULL',
        [itemId]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Gallery item not found' });
      }
      const result = await pool.query(
        `UPDATE cake_gallery_items SET status = 'approved', reviewed_by_user_id = $1, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $2 RETURNING *`,
        [req.user.id, itemId]
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/admin/gallery/:id/reject', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const itemId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM cake_gallery_items WHERE id = $1 AND deleted_at IS NULL',
        [itemId]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Gallery item not found' });
      }
      const reason = req.body?.reason || req.body?.rejection_reason || 'Rejected by moderator';
      const result = await pool.query(
        `UPDATE cake_gallery_items SET status = 'rejected', rejection_reason = $1, reviewed_by_user_id = $2, reviewed_at = NOW(), updated_at = NOW()
         WHERE id = $3 RETURNING *`,
        [reason, req.user.id, itemId]
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/admin/gallery/:id/publish', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const itemId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM cake_gallery_items WHERE id = $1 AND deleted_at IS NULL',
        [itemId]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Gallery item not found' });
      }
      const item = existing.rows[0];

      if (item.status === 'withdrawn') {
        return res.status(400).json({ message: 'Cannot publish a withdrawn customer submission' });
      }

      let imageUrl = item.image_url;
      if (!imageUrl || !String(imageUrl).trim()) {
        return res.status(400).json({ message: 'Cannot publish gallery item without a valid image' });
      }

      if (item.source_type === 'customer_design' && imageUrl && !imageUrl.startsWith('/api/gallery/images/')) {
        const snapshot = copyPreviewSnapshotToGallery(imageUrl);
        imageUrl = snapshot.url;
      }

      const result = await pool.query(
        `UPDATE cake_gallery_items
         SET status = 'published',
             image_url = $1,
             published_at = COALESCE(published_at, NOW()),
             reviewed_by_user_id = $2,
             reviewed_at = COALESCE(reviewed_at, NOW()),
             updated_at = NOW()
         WHERE id = $3 RETURNING *`,
        [imageUrl, req.user.id, itemId]
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/admin/gallery/:id/unpublish', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const itemId = Number(req.params.id);
      const existing = await pool.query(
        'SELECT * FROM cake_gallery_items WHERE id = $1 AND deleted_at IS NULL',
        [itemId]
      );
      if (!existing.rows[0]) {
        return res.status(404).json({ message: 'Gallery item not found' });
      }
      const result = await pool.query(
        `UPDATE cake_gallery_items SET status = 'unpublished', updated_at = NOW() WHERE id = $1 RETURNING *`,
        [itemId]
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.delete('/api/admin/gallery/:id', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const itemId = Number(req.params.id);
      const result = await pool.query(
        `UPDATE cake_gallery_items SET deleted_at = NOW(), status = 'unpublished', updated_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
        [itemId]
      );
      if (!result.rows[0]) {
        return res.status(404).json({ message: 'Gallery item not found' });
      }
      res.json({ message: 'Gallery item deleted successfully', id: itemId });
    } catch (error) { next(error); }
  });

  app.get('/api/design-assets', (req, res, next) => {
    try {
      const { search, type, category, color, limit } = req.query;
      const data = getAllAssets({ search, type, category, color, limit });
      res.json(data);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/design-assets/:assetId', (req, res, next) => {
    try {
      const asset = getAssetById(req.params.assetId);
      if (!asset) {
        return res.status(404).json({ message: 'Design asset not found' });
      }
      res.json(asset);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/auth/register', async (req, res, next) => {
    try {
      const input = validateRegistrationPayload(req.body);
      if (!input) return res.status(400).json({ message: 'Invalid registration details' });
      const passwordHash = hashPassword(input.password);
      const result = await pool.query(
        `INSERT INTO users (name, email, password_hash, consent_at) VALUES ($1, LOWER($2), $3, NOW())
         RETURNING id, name, email, role`,
        [input.name, input.email, passwordHash],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ message: 'Email is already registered' });
      next(error);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const input = validate(credentialsValid, req.body, res);
      if (!input) return;
      const result = await pool.query('SELECT * FROM users WHERE email = LOWER($1)', [input.email]);
      const user = result.rows[0];
      if (!user || !verifyPassword(input.password, user.password_hash)) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }
      if (user.deleted_at !== null) {
        return res.status(401).json({ message: 'Account is deactivated' });
      }
      const publicUser = { id: user.id, name: user.name, email: user.email, role: user.role };
      const token = signToken(publicUser);
      res.json({ token, user: publicUser });
    } catch (error) { next(error); }
  });

  app.post('/api/auth/forgot-password', async (req, res, next) => {
    try {
      if (!validEmail(req.body?.email)) return res.status(400).json({ message: 'Enter a valid email address' });
      const found = await pool.query('SELECT id,email FROM users WHERE email=LOWER($1)', [req.body.email]);
      const user = found.rows[0];
      let developmentToken;
      if (user) {
        const token = randomBytes(32).toString('hex');
        const tokenHash = createHash('sha256').update(token).digest('hex');
        await pool.query('DELETE FROM password_reset_tokens WHERE user_id=$1 OR expires_at<NOW()', [user.id]);
        await pool.query(
          `INSERT INTO password_reset_tokens (user_id,token_hash,expires_at)
           VALUES ($1,$2,NOW()+INTERVAL '30 minutes')`,
          [user.id, tokenHash],
        );
        await pool.query(
          `INSERT INTO notification_outbox (user_id,channel,recipient,template,payload)
           VALUES ($1,'email',$2,'password-reset',$3)`,
          [user.id, user.email, JSON.stringify({ token })],
        );
        if (process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production') developmentToken = token;
      }
      res.json({
        message: 'If that email is registered, password reset instructions have been created.',
        ...(developmentToken ? { developmentToken } : {}),
      });
    } catch (error) { next(error); }
  });

  app.post('/api/auth/reset-password', async (req, res, next) => {
    try {
      const token = String(req.body?.token || '');
      const password = req.body?.password;
      if (token.length !== 64 || !validText(password, 8, 72)) return res.status(400).json({ message: 'Invalid or expired reset request' });
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const found = await pool.query(
        `SELECT id,user_id FROM password_reset_tokens
         WHERE token_hash=$1 AND used_at IS NULL AND expires_at>NOW()`,
        [tokenHash],
      );
      if (!found.rows[0]) return res.status(400).json({ message: 'This reset link is invalid or expired' });
      await pool.query('UPDATE users SET password_hash=$1,updated_at=NOW() WHERE id=$2', [hashPassword(password), found.rows[0].user_id]);
      await pool.query('UPDATE password_reset_tokens SET used_at=NOW() WHERE id=$1', [found.rows[0].id]);
      res.json({ message: 'Password updated successfully' });
    } catch (error) { next(error); }
  });

  app.get('/api/profile', authenticate, async (req, res, next) => {
    try {
      const result = await pool.query(
        'SELECT id, name, email, phone, address, role FROM users WHERE id = $1', [req.user.id],
      );
      const profile = result.rows[0];
      res.json(profile && { ...profile, phone: decryptPII(profile.phone), address: decryptPII(profile.address) });
    } catch (error) { next(error); }
  });

  app.put('/api/profile', authenticate, async (req, res, next) => {
    try {
      const input = validate(v => validText(v.name, 2, 100) && typeof v.phone === 'string' && v.phone.length <= 30 && typeof v.address === 'string' && v.address.length <= 500, req.body, res);
      if (!input) return;
      const result = await pool.query(
        `UPDATE users SET name=$1, phone=$2, address=$3, updated_at=NOW() WHERE id=$4
         RETURNING id, name, email, phone, address, role`,
        [input.name, encryptPII(input.phone), encryptPII(input.address), req.user.id],
      );
      const profile = result.rows[0];
      res.json({ ...profile, phone: decryptPII(profile.phone), address: decryptPII(profile.address) });
    } catch (error) { next(error); }
  });

  app.get('/api/profile/export', authenticate, async (req, res, next) => {
    try {
      const [profile, orders, designs, feedback] = await Promise.all([
        pool.query('SELECT id,name,email,phone,address,role,consent_at,created_at FROM users WHERE id=$1', [req.user.id]),
        pool.query('SELECT * FROM orders WHERE user_id=$1 ORDER BY created_at DESC', [req.user.id]),
        pool.query('SELECT * FROM cake_designs WHERE user_id=$1 ORDER BY created_at DESC', [req.user.id]),
        pool.query('SELECT * FROM customer_feedback WHERE user_id=$1 ORDER BY created_at DESC', [req.user.id]),
      ]);
      const personal = profile.rows[0];
      res.json({
        profile: personal && { ...personal, phone: decryptPII(personal.phone), address: decryptPII(personal.address) },
        orders: orders.rows.map(order => ({ ...order, delivery_address: decryptPII(order.delivery_address) })),
        designs: designs.rows,
        feedback: feedback.rows,
      });
    } catch (error) { next(error); }
  });

  app.delete('/api/profile', authenticate, async (req, res, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (req.user.role === 'admin') {
        const adminCountRes = await client.query(
          "SELECT id FROM users WHERE role = 'admin' AND deleted_at IS NULL FOR UPDATE"
        );
        const otherAdmins = adminCountRes.rows.filter(u => Number(u.id) !== Number(req.user.id));
        if (otherAdmins.length === 0) {
          await client.query('ROLLBACK');
          return res.status(409).json({ message: 'Cannot deactivate the sole active administrator' });
        }
      }
      await client.query(
        `UPDATE users SET name='Deleted User',email=$1,password_hash=$2,phone='',address='',
         recommendation_opt_in=FALSE,deleted_at=NOW(),updated_at=NOW() WHERE id=$3`,
        [`deleted+${req.user.id}@cakelytix.invalid`, hashPassword(randomBytes(32).toString('hex')), req.user.id],
      );
      await client.query('COMMIT');
      res.status(204).end();
    } catch (error) {
      await client.query('ROLLBACK');
      next(error);
    } finally {
      client.release();
    }
  });

  app.get('/api/designs', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT d.*,EXISTS(SELECT 1 FROM orders o WHERE o.design_id=d.id) AS is_ordered
         FROM cake_designs d WHERE d.user_id=$1 ORDER BY d.created_at DESC`,
        [req.user.id],
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.get('/api/designs/:id', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT d.*,EXISTS(SELECT 1 FROM orders o WHERE o.design_id=d.id) AS is_ordered
         FROM cake_designs d WHERE d.id=$1 AND d.user_id=$2`,
        [req.params.id, req.user.id],
      );
      if (!result.rows[0]) return res.status(404).json({ message: 'Saved design not found' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/designs/quote', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const specification = validateDesignSpec(req.body?.specification);
      if (!specification) return res.status(400).json({ message: 'Invalid design specification' });
      const priceBreakdown = calculateDesignPriceBreakdown(specification);
      res.json({ estimatedPrice: priceBreakdown.total, priceBreakdown });
    } catch (error) { next(error); }
  });

  app.post('/api/designs', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const input = validate(designValid, req.body, res);
      if (!input) return;
      const normalized = normalizeDesignPayload(input);
      const designHash = computeDesignHash(normalized.specification);
      const result = await pool.query(
        `INSERT INTO cake_designs (user_id, name, specification, estimated_price, price_breakdown, design_hash, preview_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [req.user.id, normalized.name, normalized.specification, normalized.estimatedPrice, normalized.priceBreakdown, designHash, 'not_generated'],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.put('/api/designs/:id', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const input = validate(designValid, req.body, res);
      if (!input) return;
      const normalized = normalizeDesignPayload(input);
      const existing = await pool.query(
        'SELECT id, design_hash, preview_status, preview_image_url FROM cake_designs WHERE id=$1 AND user_id=$2',
        [req.params.id, req.user.id],
      );
      if (!existing.rows[0]) return res.status(404).json({ message: 'Saved design not found' });

      const newHash = computeDesignHash(normalized.specification);
      let previewStatus = existing.rows[0].preview_status || 'not_generated';
      if (existing.rows[0].preview_image_url && existing.rows[0].design_hash && existing.rows[0].design_hash !== newHash) {
        previewStatus = 'outdated';
      }

      const result = await pool.query(
        `UPDATE cake_designs SET name=$1,specification=$2,estimated_price=$3,price_breakdown=$4,design_hash=$5,preview_status=$6
         WHERE id=$7 AND user_id=$8 AND NOT EXISTS(SELECT 1 FROM orders WHERE design_id=$7) RETURNING *`,
        [normalized.name, normalized.specification, normalized.estimatedPrice, normalized.priceBreakdown, newHash, previewStatus, req.params.id, req.user.id],
      );
      if (!result.rows[0]) return res.status(409).json({ message: 'Ordered designs are preserved. Save your changes as a new design.' });
      res.json({ ...result.rows[0], is_ordered: false });
    } catch (error) { next(error); }
  });

  app.post('/api/designs/:id/generate-preview', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const designId = Number(req.params.id);
      if (!Number.isInteger(designId) || designId < 1) return res.status(400).json({ message: 'Invalid design ID' });
      const design = await pool.query(
        'SELECT id, user_id, name, specification, design_hash, preview_status, preview_image_url FROM cake_designs WHERE id=$1 AND user_id=$2',
        [designId, req.user.id],
      );
      if (!design.rows[0]) return res.status(404).json({ message: 'Saved design not found' });
      const spec = design.rows[0].specification;
      if (!spec || !Array.isArray(spec.tiers) || spec.tiers.length < 1) {
        return res.status(400).json({ message: 'A cake design must contain at least one tier to generate a preview' });
      }

      let additionalInstructions = '';
      if (req.body?.additionalInstructions !== undefined && req.body?.additionalInstructions !== null) {
        if (typeof req.body.additionalInstructions !== 'string') {
          return res.status(400).json({ message: 'Additional visual instructions must be a string' });
        }
        if (req.body.additionalInstructions.trim().length > 500) {
          return res.status(400).json({ message: 'Additional visual instructions must not exceed 500 characters' });
        }
        additionalInstructions = req.body.additionalInstructions.trim();
      }

      // Rate limiting: max 10 requests per minute per user
      const now = Date.now();
      const userHistory = (userPreviewRateLimits.get(req.user.id) || []).filter((t) => now - t < 60000);
      if (userHistory.length >= 10) {
        return res.status(429).json({ message: 'Rate limit exceeded for AI preview generation. Please wait before retrying.' });
      }
      userHistory.push(now);
      userPreviewRateLimits.set(req.user.id, userHistory);

      // Prevent concurrent duplicate generation requests for the same design
      if (activePreviewGenerations.has(designId)) {
        return res.status(409).json({ message: 'Preview generation already in progress for this design' });
      }
      activePreviewGenerations.add(designId);

      try {
        const preview = await generateCakeDesignPreview({
          designId,
          specification: spec,
          additionalInstructions,
          pool,
        });

        res.status(200).json(preview);
      } finally {
        activePreviewGenerations.delete(designId);
      }
    } catch (error) { next(error); }
  });

  app.get('/api/designs/:id/preview-image', authenticate, async (req, res, next) => {
    try {
      const designId = Number(req.params.id);
      if (!Number.isInteger(designId) || designId < 1) return res.status(400).json({ message: 'Invalid design ID' });
      const design = await pool.query(
        'SELECT id, user_id, preview_image_url FROM cake_designs WHERE id=$1',
        [designId]
      );
      if (!design.rows[0]) return res.status(404).json({ message: 'Saved design not found' });
      if (design.rows[0].user_id !== req.user.id && !['admin', 'staff'].includes(req.user.role)) {
        return res.status(403).json({ message: 'You do not have permission to view another customer’s private preview image' });
      }
      if (!design.rows[0].preview_image_url) {
        return res.status(404).json({ message: 'No preview image generated for this design' });
      }
      const filename = path.basename(design.rows[0].preview_image_url);
      const ext = path.extname(filename).toLowerCase().replace('.', '');
      if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
        return res.status(400).json({ message: 'Invalid image format' });
      }
      const previewsBaseDir = path.resolve(__dirname, '..', 'public', 'generated-previews');
      const safePath = path.resolve(previewsBaseDir, filename);
      if (!safePath.startsWith(previewsBaseDir)) {
        return res.status(400).json({ message: 'Invalid file path' });
      }
      const fs = require('node:fs');
      if (!fs.existsSync(safePath)) {
        return res.status(404).json({ message: 'Preview image file not found' });
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', mime);
      res.sendFile(safePath);
    } catch (error) { next(error); }
  });

  app.post('/api/designs/preview-prompt', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const specification = validateDesignSpec(req.body?.specification);
      if (!specification) return res.status(400).json({ message: 'Invalid design specification' });
      const promptData = buildCakeImagePrompt(specification, req.body?.additionalInstructions || '');
      res.status(200).json(promptData);
    } catch (error) { next(error); }
  });

  app.delete('/api/designs/:id', authenticate, allowRoles('customer', 'admin'), async (req, res, next) => {
    try {
      const designId = Number(req.params.id);
      if (!Number.isInteger(designId) || designId < 1) return res.status(400).json({ message: 'Invalid design ID' });
      const existing = await pool.query('SELECT id, user_id FROM cake_designs WHERE id=$1', [designId]);
      if (!existing.rows[0]) return res.status(404).json({ message: 'Saved design not found' });
      if (existing.rows[0].user_id !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'You do not have permission to delete another customer’s design' });
      }
      const result = await pool.query(
        `DELETE FROM cake_designs WHERE id=$1 AND user_id=$2
         AND NOT EXISTS(SELECT 1 FROM orders WHERE design_id=$1) RETURNING id`,
        [designId, req.user.id],
      );
      if (!result.rows[0]) return res.status(409).json({ message: 'Ordered designs must remain in the order history' });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.get('/api/staff/designs', authenticate, allowRoles('admin', 'staff'), async (_req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT * FROM (
           SELECT DISTINCT ON (d.id)
             d.id, d.name, d.specification, d.estimated_price, d.price_breakdown, d.created_at,
             u.id AS customer_id, u.name AS customer_name, u.email AS customer_email,
             o.id AS order_id, o.status AS order_status, o.payment_status,
             (o.id IS NOT NULL) AS is_ordered
           FROM cake_designs d
           JOIN users u ON u.id = d.user_id
           LEFT JOIN orders o ON o.design_id = d.id
           WHERE u.deleted_at IS NULL
           ORDER BY d.id, o.created_at DESC NULLS LAST
         ) sub
         ORDER BY sub.created_at DESC`,
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.get('/api/cart', authenticate, allowRoles('customer'), async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT ci.id,ci.design_id,ci.created_at,d.name,d.specification,d.estimated_price,d.price_breakdown
         FROM cart_items ci JOIN cake_designs d ON d.id=ci.design_id
         WHERE ci.user_id=$1 ORDER BY ci.created_at DESC`,
        [req.user.id],
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.post('/api/cart', authenticate, allowRoles('customer'), async (req, res, next) => {
    try {
      const designId = Number(req.body?.designId);
      if (!Number.isInteger(designId) || designId < 1) return res.status(400).json({ message: 'Choose a valid saved design' });
      const design = await pool.query('SELECT id,specification FROM cake_designs WHERE id=$1 AND user_id=$2', [designId, req.user.id]);
      if (!design.rows[0]) return res.status(404).json({ message: 'Saved design not found' });
      const priceBreakdown = calculateDesignPriceBreakdown(design.rows[0].specification);
      if (priceBreakdown.hasPendingPricing) {
        return res.status(409).json({
          message: 'This cake design includes custom shapes or components awaiting bakery pricing review. You may save the design as a draft, but cannot add it to your cart until pricing is approved.',
          code: 'PENDING_PRICING_REVIEW',
        });
      }
      const result = await pool.query(
        `INSERT INTO cart_items (user_id,design_id) VALUES ($1,$2)
         ON CONFLICT (user_id,design_id) DO UPDATE SET created_at=NOW() RETURNING *`,
        [req.user.id, designId],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.delete('/api/cart/:id', authenticate, allowRoles('customer'), async (req, res, next) => {
    try {
      const result = await pool.query('DELETE FROM cart_items WHERE id=$1 AND user_id=$2 RETURNING id', [req.params.id, req.user.id]);
      if (!result.rows[0]) return res.status(404).json({ message: 'Cart item not found' });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  app.post('/api/cart/checkout', authenticate, allowRoles('customer'), async (req, res, next) => {
    const deliveryAddress = req.body?.deliveryAddress;
    const rawPhone = String(req.body?.customerPhone || '').trim();
    const normalizedPhone = normalizeSriLankanMobile(rawPhone);
    const destinationLatitude = req.body?.destinationLatitude == null ? null : Number(req.body.destinationLatitude);
    const destinationLongitude = req.body?.destinationLongitude == null ? null : Number(req.body.destinationLongitude);
    const deliveryInstructions = req.body?.deliveryInstructions == null ? '' : String(req.body.deliveryInstructions);
    const paymentProvider = req.body?.paymentProvider === 'stripe' ? 'stripe' : 'manual';
    if (!validText(deliveryAddress, 5, 500)) return res.status(400).json({ message: 'Enter a complete delivery address' });
    if (!normalizedPhone) return res.status(400).json({ message: 'Enter a valid mobile number for SMS updates' });
    if ((destinationLatitude !== null && (!Number.isFinite(destinationLatitude) || destinationLatitude < -90 || destinationLatitude > 90)) || (destinationLongitude !== null && (!Number.isFinite(destinationLongitude) || destinationLongitude < -180 || destinationLongitude > 180))) return res.status(400).json({ message: 'Enter a valid delivery destination' });
    if (deliveryInstructions.length > 1000) return res.status(400).json({ message: 'Delivery instructions are too long' });
    if (paymentProvider === 'stripe' && !activeStripeReady) return res.status(503).json({ message: 'Stripe payment is not configured' });
    const client = await pool.connect();
    let stripeRequestInFlight = false;
    try {
      await client.query('BEGIN');
      const cart = await client.query(
        `SELECT ci.id,ci.design_id,d.name,d.specification,d.estimated_price,d.price_breakdown
         FROM cart_items ci JOIN cake_designs d ON d.id=ci.design_id
         WHERE ci.user_id=$1 ORDER BY ci.created_at FOR UPDATE`,
        [req.user.id],
      );
      if (!cart.rows.length) {
        await client.query('ROLLBACK');
        return res.status(409).json({ message: 'Your cart is empty' });
      }
      const cartSignature = createHash('sha256').update(JSON.stringify({
        userId: req.user.id,
        cart: cart.rows.map((item) => ({ id: item.id, designId: item.design_id, amount: calculateDesignPriceBreakdown(item.specification).total })),
        deliveryAddress,
        destinationLatitude,
        destinationLongitude,
        deliveryInstructions,
      })).digest('hex').slice(0, 32);

      if (paymentProvider === 'stripe') {
        const pending = await client.query(
          `SELECT checkout_session_id FROM checkout_batches
           WHERE user_id=$1 AND provider='stripe' AND status='Pending' AND cart_signature=$2 AND checkout_session_id IS NOT NULL
           ORDER BY created_at DESC LIMIT 1`,
          [req.user.id, cartSignature],
        );
        if (pending.rows.length === 1) {
          await client.query('ROLLBACK');
          stripeRequestInFlight = true;
          const existingSession = await activeStripeClient.checkout.sessions.retrieve(pending.rows[0].checkout_session_id);
          stripeRequestInFlight = false;
          return res.status(200).json({ orders: [], paymentProvider: 'stripe', checkoutUrl: existingSession.url, stripeSessionId: existingSession.id, reused: true });
        }
      }
      const contact = await client.query('SELECT email,phone FROM users WHERE id=$1', [req.user.id]);
      const recipient = contact.rows[0] || {};
      const encryptedPhone = encryptPII(normalizedPhone);
      await client.query('UPDATE users SET phone=$1,updated_at=NOW() WHERE id=$2', [encryptedPhone, req.user.id]);
      recipient.phone = encryptedPhone;
      const orders = [];
      for (const item of cart.rows) {
        const priceBreakdown = calculateDesignPriceBreakdown(item.specification);
        if (priceBreakdown.hasPendingPricing) {
          await client.query('ROLLBACK');
          return res.status(409).json({ message: 'Your cart contains 3D assets with pending bakery pricing. Remove or update those designs before checkout.' });
        }
        const created = await client.query(
          `INSERT INTO orders (user_id,design_id,cake_name,amount,delivery_address,design_snapshot,price_breakdown,customer_phone)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
          [req.user.id, item.design_id, item.name, priceBreakdown.total, encryptPII(deliveryAddress), item.specification, priceBreakdown, encryptedPhone],
        );
        const order = created.rows[0];
        orders.push(order);
        await client.query(
          `INSERT INTO deliveries (order_id,pickup_latitude,pickup_longitude,destination_latitude,destination_longitude,destination_instructions,simulated_latitude,simulated_longitude)
           VALUES ($1,8.587400,81.215200,$2,$3,$4,8.587400,81.215200)`,
          [order.id, destinationLatitude, destinationLongitude, deliveryInstructions],
        );
        await client.query(
          `INSERT INTO notification_outbox (user_id,channel,recipient,template,payload)
           SELECT $1::BIGINT,'email',$2::TEXT,'order-created',$3::JSONB WHERE $2::TEXT <> ''`,
          [req.user.id, recipient.email || '', JSON.stringify({ orderId: order.id })],
        );
      }
      let stripeSession = null;
      if (paymentProvider === 'stripe') {
        const totalAmount = orders.reduce((sum, order) => sum + Number(order.amount), 0);
        const payment = await client.query(
          `INSERT INTO payments (order_id,provider,provider_reference,checkout_session_id,amount,currency,status)
           VALUES ($1,'stripe',NULL,NULL,$2,$3,'Pending')
           ON CONFLICT (order_id) DO UPDATE SET provider='stripe',provider_reference=EXCLUDED.provider_reference,checkout_session_id=EXCLUDED.checkout_session_id,status='Pending',amount=EXCLUDED.amount,currency=EXCLUDED.currency,updated_at=NOW()
           RETURNING *`,
          [orders[0].id, totalAmount, business.currency],
        );
        const batch = await client.query(
          `INSERT INTO checkout_batches (user_id,provider,payment_id,cart_signature,amount,currency,customer_phone,status)
           VALUES ($1,'stripe',$2,$3,$4,$5,$6,'Pending')
           RETURNING *`,
          [req.user.id, payment.rows[0].id, cartSignature, totalAmount, business.currency, encryptedPhone],
        );
        for (const order of orders) {
          await client.query(
            `INSERT INTO checkout_batch_orders (checkout_batch_id,order_id,design_id)
             VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
            [batch.rows[0].id, order.id, order.design_id],
          );
        }
        stripeRequestInFlight = true;
        stripeSession = await createStripeCheckoutSession({
          orders,
          customerEmail: recipient.email || undefined,
          userId: req.user.id,
          batchId: batch.rows[0].id,
          cartSignature,
          idempotencyKey: `cart-checkout-v2-${req.user.id}-${cartSignature}`,
          stripe: activeStripeClient,
        });
        stripeRequestInFlight = false;
        await client.query(
          `UPDATE checkout_batches SET checkout_session_id=$1, updated_at=NOW() WHERE id=$2`,
          [stripeSession.id, batch.rows[0].id],
        );
        await client.query(
          `UPDATE payments SET provider_reference=$1, checkout_session_id=$1, updated_at=NOW() WHERE id=$2`,
          [stripeSession.id, payment.rows[0].id],
        );
      }
      if (paymentProvider !== 'stripe') await client.query('DELETE FROM cart_items WHERE user_id=$1', [req.user.id]);
      await client.query('COMMIT');
      res.status(201).json({ orders, paymentProvider, checkoutUrl: stripeSession?.url || null, stripeSessionId: stripeSession?.id || null });
    } catch (error) {
      await client.query('ROLLBACK');
      if (paymentProvider === 'stripe' && error.code === '23505') {
        return res.status(409).json({ message: 'A pending Stripe checkout already exists for this cart. Please refresh and try again.' });
      }
      if (paymentProvider === 'stripe' && stripeRequestInFlight) {
        logStripeCheckoutError(error);
        return res.status(502).json({
          message: 'Could not create Stripe checkout session. Please try again.',
          detail: process.env.NODE_ENV === 'production' ? undefined : stripeCheckoutFailureDetail(error),
        });
      }
      if (paymentProvider === 'stripe') {
        console.error('Stripe checkout persistence failed:', {
          code: error?.code,
          constraint: error?.constraint,
          table: error?.table,
          message: error?.message,
        });
        return res.status(500).json({
          message: 'Could not save Stripe checkout session. Please try again.',
          detail: process.env.NODE_ENV === 'production' ? undefined : checkoutPersistenceFailureDetail(error),
        });
      }
      return next(error);
    } finally { client.release(); }
  });

  app.post('/api/payments/stripe/confirm', authenticate, allowRoles('customer'), async (req, res, next) => {
    try {
      if (!activeStripeReady) return res.status(503).json({ message: 'Stripe test checkout is not configured' });
      const sessionId = req.body?.sessionId;
      if (!validText(sessionId, 8, 255)) return res.status(400).json({ message: 'Missing Stripe session' });
      const result = await getStripeSessionStatus(pool, sessionId, req.user.id, activeStripeClient, activeStripeReady);
      if (!result) return res.status(404).json({ message: 'Payment session not found' });
      res.json(result);
    } catch (error) { next(error); }
  });

  app.get('/api/payments/stripe/session/:sessionId', authenticate, allowRoles('customer'), async (req, res, next) => {
    try {
      if (!activeStripeReady) return res.status(503).json({ message: 'Stripe test checkout is not configured' });
      const sessionId = String(req.params.sessionId || '');
      if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return res.status(400).json({ message: 'Invalid payment session' });
      const result = await getStripeSessionStatus(pool, sessionId, req.user.id, activeStripeClient, activeStripeReady);
      if (!result) return res.status(404).json({ message: 'Payment session not found' });
      res.json(result);
    } catch (error) { next(error); }
  });

  app.get('/api/orders', authenticate, async (req, res, next) => {
    try {
      const clauses = [];
      const values = [];
      const add = (value) => { values.push(value); return `$${values.length}`; };
      if (req.user.role === 'customer') clauses.push(`o.user_id=${add(req.user.id)}`);
      if (req.user.role === 'delivery_partner') clauses.push(`d.assigned_partner_id=${add(req.user.id)}`);
      const search = String(req.query.search || '').trim();
      if (search) {
        const token = `%${search.toLowerCase()}%`;
        const slot = add(token);
        const idNumber = Number(search);
        clauses.push(`(LOWER(o.cake_name) LIKE ${slot} OR LOWER(u.name) LIKE ${slot} OR LOWER(u.email) LIKE ${slot}${Number.isFinite(idNumber) ? ` OR o.id=${add(idNumber)}` : ''})`);
      }
      if (['Pending', 'Processing', 'Completed', 'Cancelled'].includes(req.query.status)) clauses.push(`o.status=${add(req.query.status)}`);
      if (['Unpaid', 'Paid', 'Refunded'].includes(req.query.paymentStatus)) clauses.push(`o.payment_status=${add(req.query.paymentStatus)}`);
      if (['Preparing', 'Ready', 'Out for delivery', 'Delivered', 'PLACED', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED_TO_DRIVER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'ARRIVED', 'DELIVERED', 'CANCELLED', 'DELIVERY_FAILED'].includes(req.query.deliveryStatus)) clauses.push(`d.delivery_status=${add(req.query.deliveryStatus)}`);
      const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
      const offset = Math.max(Number(req.query.offset) || 0, 0);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const limitSlot = add(limit);
      const offsetSlot = add(offset);
      const result = await pool.query(
        `SELECT o.*, u.name AS customer_name, d.delivery_status, d.estimated_time, d.assigned_partner_id,
                f.rating AS feedback_rating, f.comments AS feedback_comments,
                COALESCE(o.design_snapshot, cd.specification) AS design_specification,
                COALESCE(o.price_breakdown, cd.price_breakdown) AS price_breakdown,
                cd.estimated_price AS design_estimated_price
         FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN deliveries d ON d.order_id=o.id
         LEFT JOIN customer_feedback f ON f.order_id=o.id AND f.user_id=o.user_id
         LEFT JOIN cake_designs cd ON cd.id=o.design_id
         ${where} ORDER BY o.created_at DESC LIMIT ${limitSlot} OFFSET ${offsetSlot}`,
        values,
      );
      res.json(result.rows.map(order => ({ ...order, delivery_address: decryptPII(order.delivery_address) })));
    } catch (error) { next(error); }
  });

  app.post('/api/orders', authenticate, async (req, res, next) => {
    try {
      const input = validate(orderValid, req.body, res);
      if (!input) return;
      const design = await pool.query('SELECT id,name,specification FROM cake_designs WHERE id=$1 AND user_id=$2', [Number(input.designId), req.user.id]);
      if (!design.rows[0]) return res.status(404).json({ message: 'Saved design not found' });
      const priceBreakdown = calculateDesignPriceBreakdown(design.rows[0].specification);
      if (priceBreakdown.hasPendingPricing) {
        return res.status(409).json({ message: 'This design contains 3D assets with pending bakery pricing and cannot be ordered yet.' });
      }
      const result = await pool.query(
        `INSERT INTO orders (user_id, design_id, cake_name, amount, delivery_address, design_snapshot, price_breakdown)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [req.user.id, design.rows[0].id, design.rows[0].name, priceBreakdown.total, encryptPII(input.deliveryAddress), design.rows[0].specification, priceBreakdown],
      );
      await pool.query(
        `INSERT INTO deliveries (order_id,pickup_latitude,pickup_longitude,destination_latitude,destination_longitude,destination_instructions,simulated_latitude,simulated_longitude)
         VALUES ($1,8.587400,81.215200,$2,$3,$4,8.587400,81.215200)`,
        [result.rows[0].id, input.destinationLatitude ?? null, input.destinationLongitude ?? null, input.deliveryInstructions || ''],
      );
      const contact = await pool.query('SELECT email, phone FROM users WHERE id=$1', [req.user.id]);
      const recipient = contact.rows[0] || {};
      await pool.query(
        `INSERT INTO notification_outbox (user_id,channel,recipient,template,payload)
         SELECT $1::BIGINT,'email',$2::TEXT,'order-created',$3::JSONB WHERE $2::TEXT <> ''`,
        [req.user.id, recipient.email || '', JSON.stringify({ orderId: result.rows[0].id })],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.patch('/api/orders/:id/status', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const input = validate(v => ['Pending', 'Processing', 'Completed', 'Cancelled'].includes(v.status), req.body, res);
      if (!input) return;
      const current = await pool.query('SELECT id,user_id,amount,payment_status FROM orders WHERE id=$1', [req.params.id]);
      if (!current.rows[0]) return res.status(404).json({ message: 'Order not found' });
      if (input.status === 'Processing' && current.rows[0].payment_status !== 'Paid') {
        return res.status(409).json({ message: 'Payment must be confirmed before production starts' });
      }
      if (input.status === 'Completed' && current.rows[0].payment_status !== 'Paid') {
        return res.status(409).json({ message: 'Confirm payment before completing this order' });
      }
      const result = await pool.query('UPDATE orders SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *', [input.status, req.params.id]);
      if (input.status === 'Processing') {
        await queueUserNotification(pool, current.rows[0].user_id, 'order-processing', { orderId: Number(req.params.id) });
      }
      if (input.status === 'Completed') {
        await pool.query(
          `INSERT INTO loyalty_transactions (user_id,order_id,transaction_type,points,description)
           SELECT user_id,id,'Earn',FLOOR(amount/100)::int,'Points earned from completed order' FROM orders
           WHERE id=$1 AND FLOOR(amount/100)>0
           ON CONFLICT (order_id) WHERE transaction_type='Earn' DO NOTHING`,
          [req.params.id],
        );
        await pool.query("UPDATE deliveries SET delivery_status='Ready',updated_at=NOW() WHERE order_id=$1", [req.params.id]);
        await queueUserNotification(pool, current.rows[0].user_id, 'order-ready', { orderId: Number(req.params.id) });
        await queueAssignedPartnerNotification(pool, req.params.id, 'delivery-ready');
      }
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.patch('/api/orders/:id/payment', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const input = validate(v => ['Unpaid', 'Paid', 'Refunded'].includes(v.paymentStatus), req.body, res);
      if (!input) return;
      const current = await pool.query('SELECT id,user_id,amount FROM orders WHERE id=$1', [req.params.id]);
      if (!current.rows[0]) return res.status(404).json({ message: 'Order not found' });
      const result = await pool.query('UPDATE orders SET payment_status=$1, updated_at=NOW() WHERE id=$2 RETURNING *', [input.paymentStatus, req.params.id]);
      const paymentStatus = input.paymentStatus === 'Unpaid' ? 'Pending' : input.paymentStatus;
      await pool.query(
        `INSERT INTO payments (order_id,provider,provider_reference,amount,currency,status)
         VALUES ($1,'demo-manual',$2,$3,$4,$5)
         ON CONFLICT (order_id) DO UPDATE SET status=EXCLUDED.status,provider_reference=EXCLUDED.provider_reference,updated_at=NOW()`,
        [req.params.id, `DEMO-${req.params.id}`, Number(current.rows[0].amount), business.currency, paymentStatus],
      );
      if (input.paymentStatus === 'Refunded') {
        await pool.query(
          `INSERT INTO loyalty_transactions (user_id,order_id,transaction_type,points,description)
           SELECT user_id,id,'Adjust',-FLOOR(amount/100)::int,'Points reversed after refund' FROM orders
           WHERE id=$1 AND EXISTS (SELECT 1 FROM loyalty_transactions WHERE order_id=$1 AND transaction_type='Earn')
           ON CONFLICT (order_id) WHERE transaction_type='Adjust' DO UPDATE SET points=EXCLUDED.points,description=EXCLUDED.description`,
          [req.params.id],
        );
      } else if (input.paymentStatus === 'Paid') {
        await pool.query("DELETE FROM loyalty_transactions WHERE order_id=$1 AND transaction_type='Adjust'", [req.params.id]);
      }
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/admin/dashboard-summary', authenticate, allowRoles('admin', 'staff'), async (_req, res, next) => {
    try {
      const result = await pool.query(`SELECT COUNT(*)::int AS total_orders, COALESCE(SUM(amount),0)::float AS total_revenue,
        COUNT(*) FILTER (WHERE status='Pending')::int AS pending_orders,
        COUNT(*) FILTER (WHERE status='Processing')::int AS processing_orders,
        COUNT(*) FILTER (WHERE status='Completed')::int AS completed_orders FROM orders`);
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/crm/customers', authenticate, allowRoles('admin', 'staff'), async (_req, res, next) => {
    try {
      const result = await pool.query(`SELECT u.id,u.name,u.email,u.phone,COUNT(o.id)::int AS total_orders,
        COALESCE(SUM(o.amount),0)::float AS lifetime_value,n.notes FROM users u
        LEFT JOIN orders o ON o.user_id=u.id LEFT JOIN crm_notes n ON n.user_id=u.id
        WHERE u.role='customer' GROUP BY u.id,n.notes ORDER BY u.created_at DESC`);
      res.json(result.rows.map(customer => ({ ...customer, phone: decryptPII(customer.phone) })));
    } catch (error) { next(error); }
  });

  app.put('/api/crm/customers/:id/note', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const input = validate(v => typeof v.notes === 'string' && v.notes.length <= 2000, req.body, res);
      if (!input) return;
      const result = await pool.query(`INSERT INTO crm_notes (user_id,notes) VALUES ($1,$2)
        ON CONFLICT (user_id) DO UPDATE SET notes=$2,updated_at=NOW() RETURNING *`, [req.params.id, input.notes]);
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/staff/feedback', authenticate, allowRoles('admin', 'staff'), async (_req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT f.id, f.user_id, f.order_id, f.rating, f.comments, f.created_at,
                u.name AS customer_name, u.email AS customer_email,
                o.cake_name, o.amount, o.status AS order_status
         FROM customer_feedback f
         JOIN users u ON u.id = f.user_id
         JOIN orders o ON o.id = f.order_id
         ORDER BY f.created_at DESC LIMIT 50`
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.patch('/api/orders/:id/kitchen-stages', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Valid order ID is required' });
      }

      const current = await pool.query('SELECT id, status, kitchen_stage_1, kitchen_stage_2, kitchen_stage_3 FROM orders WHERE id=$1', [id]);
      if (!current.rows[0]) {
        return res.status(404).json({ message: 'Order not found' });
      }

      const body = req.body || {};
      const s1 = body.kitchen_stage_1 !== undefined ? Boolean(body.kitchen_stage_1) : (body.stage1 !== undefined ? Boolean(body.stage1) : null);
      const s2 = body.kitchen_stage_2 !== undefined ? Boolean(body.kitchen_stage_2) : (body.stage2 !== undefined ? Boolean(body.stage2) : null);
      const s3 = body.kitchen_stage_3 !== undefined ? Boolean(body.kitchen_stage_3) : (body.stage3 !== undefined ? Boolean(body.stage3) : null);

      if (s1 === null && s2 === null && s3 === null) {
        return res.status(400).json({ message: 'At least one kitchen stage must be provided' });
      }

      const result = await pool.query(
        `UPDATE orders
         SET kitchen_stage_1 = COALESCE($1, kitchen_stage_1),
             kitchen_stage_2 = COALESCE($2, kitchen_stage_2),
             kitchen_stage_3 = COALESCE($3, kitchen_stage_3),
             updated_at = NOW()
         WHERE id = $4
         RETURNING id, status, kitchen_stage_1, kitchen_stage_2, kitchen_stage_3`,
        [s1, s2, s3, id]
      );
      const row = result.rows[0];
      res.json({
        ...row,
        stage1: row.kitchen_stage_1,
        stage2: row.kitchen_stage_2,
        stage3: row.kitchen_stage_3,
      });
    } catch (error) { next(error); }
  });

  app.get('/api/inventory', authenticate, allowRoles('admin', 'staff'), async (_req, res, next) => {
    try {
      const result = await pool.query(
        'SELECT id, name, category, quantity::float, unit, min_threshold::float, last_restocked_at, created_at, updated_at FROM bakery_inventory ORDER BY category ASC, name ASC'
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.patch('/api/inventory/:id/adjust', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Valid inventory ID is required' });
      }

      const current = await pool.query('SELECT * FROM bakery_inventory WHERE id=$1', [id]);
      if (!current.rows[0]) {
        return res.status(404).json({ message: 'Inventory item not found' });
      }

      const { delta, quantity } = req.body || {};
      if (delta === undefined && quantity === undefined) {
        return res.status(400).json({ message: 'Either delta or quantity must be provided' });
      }

      const currentQty = Number(current.rows[0].quantity);
      let newQty;
      if (delta !== undefined) {
        const deltaNum = Number(delta);
        if (!Number.isFinite(deltaNum)) {
          return res.status(400).json({ message: 'Delta must be a finite number' });
        }
        newQty = Math.max(0, Math.round((currentQty + deltaNum) * 100) / 100);
      } else {
        const qtyNum = Number(quantity);
        if (!Number.isFinite(qtyNum) || qtyNum < 0) {
          return res.status(400).json({ message: 'Quantity must be a non-negative number' });
        }
        newQty = Math.round(qtyNum * 100) / 100;
      }

      const restocked = newQty > currentQty;
      const result = await pool.query(
        `UPDATE bakery_inventory
         SET quantity = $1,
             last_restocked_at = CASE WHEN $2 THEN NOW() ELSE last_restocked_at END,
             updated_at = NOW()
         WHERE id = $3
         RETURNING id, name, category, quantity::float, unit, min_threshold::float, last_restocked_at, created_at, updated_at`,
        [newQty, restocked, id]
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/inventory', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const { name, category, quantity, unit, min_threshold } = req.body || {};
      const trimmedName = String(name || '').trim();
      const trimmedCategory = String(category || '').trim();
      const trimmedUnit = String(unit || '').trim();
      const qtyNum = Number(quantity ?? 0);
      const minThresholdNum = Number(min_threshold ?? 5);

      if (!trimmedName || trimmedName.length > 100) {
        return res.status(400).json({ message: 'Name is required and must not exceed 100 characters' });
      }
      if (!trimmedCategory || trimmedCategory.length > 50) {
        return res.status(400).json({ message: 'Category is required and must not exceed 50 characters' });
      }
      if (!trimmedUnit || trimmedUnit.length > 20) {
        return res.status(400).json({ message: 'Unit is required and must not exceed 20 characters' });
      }
      if (!Number.isFinite(qtyNum) || qtyNum < 0) {
        return res.status(400).json({ message: 'Quantity must be a non-negative number' });
      }
      if (!Number.isFinite(minThresholdNum) || minThresholdNum < 0) {
        return res.status(400).json({ message: 'Minimum threshold must be a non-negative number' });
      }

      const result = await pool.query(
        `INSERT INTO bakery_inventory (name, category, quantity, unit, min_threshold)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, category, quantity::float, unit, min_threshold::float, last_restocked_at, created_at, updated_at`,
        [trimmedName, trimmedCategory, qtyNum, trimmedUnit, minThresholdNum]
      );
      res.status(201).json(result.rows[0]);
    } catch (error) {
      if (error && error.code === '23505') {
        return res.status(409).json({ message: 'An inventory item with this name already exists' });
      }
      next(error);
    }
  });

  app.get('/api/delivery/:orderId', authenticate, async (req, res, next) => {
    try {
      const result = await pool.query(`SELECT d.* FROM deliveries d JOIN orders o ON o.id=d.order_id
        WHERE d.order_id=$1 AND ($2 IN ('admin','staff') OR o.user_id=$3 OR d.assigned_partner_id=$3)`, [req.params.orderId, req.user.role, req.user.id]);
      if (!result.rows[0]) return res.status(404).json({ message: 'Delivery not found' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.patch('/api/delivery/:orderId', authenticate, allowRoles('admin', 'staff', 'delivery_partner'), async (req, res, next) => {
    try {
      const input = validate(v => ['PLACED', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED_TO_DRIVER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'ARRIVED', 'DELIVERED', 'CANCELLED', 'DELIVERY_FAILED', 'Preparing', 'Ready', 'Out for delivery', 'Delivered'].includes(v.deliveryStatus) && (v.estimatedTime === null || typeof v.estimatedTime === 'string'), req.body, res);
      if (!input) return;
      const current = await pool.query('SELECT id,delivery_status,assigned_partner_id FROM deliveries WHERE order_id=$1', [req.params.orderId]);
      if (!current.rows[0]) return res.status(404).json({ message: 'Assigned delivery not found' });
      if (req.user.role === 'delivery_partner' && Number(current.rows[0].assigned_partner_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Not assigned to this delivery' });
      if (!canTransition(current.rows[0].delivery_status, input.deliveryStatus)) return res.status(409).json({ message: 'Invalid delivery status transition' });
      const simulated = { Preparing: [8.587400, 81.215200], Ready: [8.587900, 81.216000], 'Out for delivery': [8.576800, 81.225600], Delivered: [8.567200, 81.233400], OUT_FOR_DELIVERY: [8.576800, 81.225600], DELIVERED: [8.567200, 81.233400] }[input.deliveryStatus] || [8.587400, 81.215200];
      const result = await pool.query(`UPDATE deliveries SET delivery_status=$1,estimated_time=$2,
        simulated_latitude=$3,simulated_longitude=$4,updated_at=NOW()
        WHERE order_id=$5 AND ($6<>'delivery_partner' OR assigned_partner_id=$7) RETURNING *`, [input.deliveryStatus, input.estimatedTime, simulated[0], simulated[1], req.params.orderId, req.user.role, req.user.id]);
      if (!result.rows[0]) return res.status(404).json({ message: 'Assigned delivery not found' });
      const order = await pool.query('SELECT user_id FROM orders WHERE id=$1', [req.params.orderId]);
      if (order.rows[0]) {
        if (['Ready', 'READY_FOR_PICKUP'].includes(input.deliveryStatus)) {
          await queueUserNotification(pool, order.rows[0].user_id, 'order-ready', { orderId: Number(req.params.orderId) });
          await queueAssignedPartnerNotification(pool, req.params.orderId, 'delivery-ready');
        } else if (['Out for delivery', 'OUT_FOR_DELIVERY'].includes(input.deliveryStatus)) {
          await queueUserNotification(pool, order.rows[0].user_id, 'delivery-started', { orderId: Number(req.params.orderId), estimatedTime: input.estimatedTime });
        } else if (['Delivered', 'DELIVERED'].includes(input.deliveryStatus)) {
          await queueUserNotification(pool, order.rows[0].user_id, 'delivery-delivered', { orderId: Number(req.params.orderId) });
        }
      }
      broadcastStatusChange(result.rows[0].id, { delivery_id: Number(result.rows[0].id), order_id: Number(req.params.orderId), status: input.deliveryStatus });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.patch('/api/delivery/:orderId/assign', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const partner = await pool.query("SELECT id FROM users WHERE id=$1 AND role='delivery_partner'", [req.body?.partnerId]);
      if (!partner.rows[0]) return res.status(400).json({ message: 'Select a valid delivery partner' });
      const result = await pool.query('UPDATE deliveries SET assigned_partner_id=$1,delivery_status=\'ASSIGNED_TO_DRIVER\',updated_at=NOW() WHERE order_id=$2 RETURNING *', [req.body.partnerId, req.params.orderId]);
      if (!result.rows[0]) return res.status(404).json({ message: 'Delivery not found' });
      await queueUserNotification(pool, req.body.partnerId, 'delivery-assigned', { orderId: Number(req.params.orderId), deliveryStatus: result.rows[0]?.delivery_status });
      if (result.rows[0]?.delivery_status === 'Ready' || result.rows[0]?.delivery_status === 'READY_FOR_PICKUP') await queueUserNotification(pool, req.body.partnerId, 'delivery-ready', { orderId: Number(req.params.orderId) });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  // Modern Live Delivery Tracking Endpoints
  app.post('/api/deliveries/:id/assign', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const partnerId = Number(req.body?.partnerId);
      if (!Number.isInteger(paramId) || !Number.isInteger(partnerId)) {
        return res.status(400).json({ message: 'Valid delivery ID and partner ID required' });
      }

      const partner = await pool.query("SELECT id FROM users WHERE id=$1 AND role='delivery_partner' AND deleted_at IS NULL", [partnerId]);
      if (!partner.rows[0]) return res.status(404).json({ message: 'Delivery partner not found' });

      const result = await pool.query(
        `UPDATE deliveries 
         SET assigned_partner_id = $1, delivery_status = 'ASSIGNED_TO_DRIVER', updated_at = NOW() 
         WHERE id = $2 OR order_id = $2 RETURNING *`,
        [partnerId, paramId],
      );

      if (!result.rows[0]) return res.status(404).json({ message: 'Delivery not found' });

      const delivery = result.rows[0];
      await queueUserNotification(pool, partnerId, 'delivery-assigned', { orderId: Number(delivery.order_id), deliveryId: Number(delivery.id) });
      broadcastStatusChange(delivery.id, { delivery_id: Number(delivery.id), order_id: Number(delivery.order_id), status: 'ASSIGNED_TO_DRIVER' });

      res.json(delivery);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/deliveries/:id/start', authenticate, allowRoles('delivery_partner', 'admin', 'staff'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const deliveryRes = await pool.query('SELECT * FROM deliveries WHERE id = $1 OR order_id = $1', [paramId]);
      const delivery = deliveryRes.rows[0];
      if (!delivery) return res.status(404).json({ message: 'Delivery not found' });

      if (req.user.role === 'delivery_partner' && Number(delivery.assigned_partner_id) !== Number(req.user.id)) {
        return res.status(403).json({ message: 'Not assigned to this delivery' });
      }
      if (TERMINAL_STATUSES.has(delivery.delivery_status)) return res.status(409).json({ message: 'This delivery is no longer active' });
      if (!['ASSIGNED_TO_DRIVER', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP', 'Ready'].includes(delivery.delivery_status)) return res.status(409).json({ message: 'Pick up the assigned delivery before starting it' });

      const startLat = delivery.pickup_latitude || 8.5874;
      const startLng = delivery.pickup_longitude || 81.2152;
      const endLat = delivery.destination_latitude || 8.5672;
      const endLng = delivery.destination_longitude || 81.2334;
      const route = await getRoute(startLat, startLng, endLat, endLng);

      const result = await pool.query(
        `UPDATE deliveries 
         SET delivery_status = 'OUT_FOR_DELIVERY', 
             started_at = COALESCE(started_at, NOW()),
             eta_minutes = $1, remaining_distance_km = $2, route_geometry = $3::jsonb,
             route_distance_meters = $4, route_duration_seconds = $5, route_updated_at = NOW(), route_state = 'ON_ROUTE', updated_at = NOW()
         WHERE id = $6 RETURNING *`,
        [Math.max(Math.ceil(route.durationSeconds / 60), 1), (route.distanceMeters / 1000).toFixed(2), JSON.stringify(route.geometry), route.distanceMeters, route.durationSeconds, delivery.id],
      );

      const updated = result.rows[0];
      const order = await pool.query('SELECT user_id FROM orders WHERE id = $1', [updated.order_id]);
      if (order.rows[0]) {
        await queueUserNotification(pool, order.rows[0].user_id, 'delivery-started', { orderId: Number(updated.order_id), etaMinutes: updated.eta_minutes });
      }

      broadcastStatusChange(updated.id, { delivery_id: Number(updated.id), order_id: Number(updated.order_id), status: 'OUT_FOR_DELIVERY', eta_minutes: updated.eta_minutes });
      broadcastRouteRerouted(updated.id, { delivery_id: Number(updated.id), order_id: Number(updated.order_id), route_geometry: updated.route_geometry, eta_minutes: updated.eta_minutes, remaining_distance_km: updated.remaining_distance_km, route_state: 'ON_ROUTE' });
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/deliveries/:id/pickup', authenticate, allowRoles('delivery_partner', 'admin', 'staff'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const found = await pool.query('SELECT * FROM deliveries WHERE id=$1 OR order_id=$1', [paramId]);
      const delivery = found.rows[0];
      if (!delivery) return res.status(404).json({ message: 'Delivery not found' });
      if (req.user.role === 'delivery_partner' && Number(delivery.assigned_partner_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Not assigned to this delivery' });
      if (!canTransition(delivery.delivery_status, 'PICKED_UP')) return res.status(409).json({ message: 'Delivery is not ready for pickup' });
      const result = await pool.query("UPDATE deliveries SET delivery_status='PICKED_UP',updated_at=NOW() WHERE id=$1 RETURNING *", [delivery.id]);
      broadcastStatusChange(delivery.id, { delivery_id: Number(delivery.id), order_id: Number(delivery.order_id), status: 'PICKED_UP' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/deliveries/:id/location', authenticate, allowRoles('delivery_partner'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const parsed = validateLocation(req.body || {});
      if (parsed.error) return res.status(400).json({ message: parsed.error });
      const deliveryRes = await pool.query('SELECT * FROM deliveries WHERE (id = $1 OR order_id = $1) AND assigned_partner_id = $2', [paramId, req.user.id]);
      const delivery = deliveryRes.rows[0];
      if (!delivery) return res.status(404).json({ message: 'Active assigned delivery not found' });
      if (!TRACKABLE_STATUSES.has(normalizeStatus(delivery.delivery_status))) return res.status(409).json({ message: 'Live location is not active for this delivery status' });
      if (delivery.last_location_at && Date.now() - new Date(delivery.last_location_at).getTime() < 2500) return res.status(429).json({ message: 'Location updates are arriving too quickly' });
      if (parsed.accuracy !== null && parsed.accuracy > 100) return res.json({ status: 'ignored', message: 'Accuracy threshold exceeded' });

      const destLat = delivery.destination_latitude || 8.5672;
      const destLng = delivery.destination_longitude || 81.2334;
      const remainingDistKm = haversineMeters(parsed.latitude, parsed.longitude, destLat, destLng) / 1000;

      let newStatus = delivery.delivery_status;
      if (remainingDistKm <= 0.3 && ['OUT_FOR_DELIVERY', 'PICKED_UP'].includes(delivery.delivery_status)) {
        newStatus = 'NEAR_CUSTOMER';
      }
      const deviationMeters = pointToRouteMeters(parsed.latitude, parsed.longitude, delivery.route_geometry);
      const threshold = Math.max(75, (parsed.accuracy || 0) * 1.5);
      const reliableOffRoute = deviationMeters !== null && parsed.accuracy !== null && parsed.accuracy <= 50 && deviationMeters > threshold;
      const consecutiveOffRoute = reliableOffRoute ? Number(delivery.consecutive_off_route_updates || 0) + 1 : 0;
      const routeState = consecutiveOffRoute >= 3 ? 'REROUTING' : reliableOffRoute ? 'POSSIBLY_OFF_ROUTE' : 'ON_ROUTE';
      const shouldSample = !delivery.location_history_at || Date.now() - new Date(delivery.location_history_at).getTime() >= 20000 || newStatus !== delivery.delivery_status;
      const etaMinutes = delivery.route_duration_seconds ? Math.max(Math.ceil(delivery.route_duration_seconds / 60), 1) : Math.max(Math.ceil((remainingDistKm / 25) * 60), 1);

      const updateRes = await pool.query(
        `UPDATE deliveries 
         SET simulated_latitude = $1, simulated_longitude = $2, current_latitude = $3, current_longitude = $4,
             current_accuracy = $5, current_speed = $6, current_heading = $7, last_location_at = $8,
             eta_minutes = $9, remaining_distance_km = $10, delivery_status = $11, route_state = $12,
             consecutive_off_route_updates = $13, updated_at = NOW()
         WHERE id = $14 RETURNING *`,
        [parsed.latitude, parsed.longitude, parsed.latitude, parsed.longitude, parsed.accuracy, parsed.speed, parsed.heading, parsed.recordedAt, etaMinutes, remainingDistKm.toFixed(2), newStatus, routeState, consecutiveOffRoute, delivery.id],
      );

      const updated = updateRes.rows[0];
      if (newStatus === 'NEAR_CUSTOMER' && !delivery.nearby_notified_at) {
        await pool.query('UPDATE deliveries SET nearby_notified_at=NOW() WHERE id=$1 AND nearby_notified_at IS NULL', [delivery.id]);
        const owner = await pool.query('SELECT user_id FROM orders WHERE id=$1', [delivery.order_id]);
        if (owner.rows[0]) await queueUserNotification(pool, owner.rows[0].user_id, 'delivery-nearby', { orderId: Number(delivery.order_id) });
      }
      if (shouldSample) {
        await pool.query(
          `INSERT INTO delivery_locations (delivery_id,driver_id,latitude,longitude,accuracy,speed,heading,recorded_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [delivery.id, req.user.id, parsed.latitude, parsed.longitude, parsed.accuracy, parsed.speed, parsed.heading, parsed.recordedAt],
        );
        await pool.query('UPDATE deliveries SET location_history_at=$1 WHERE id=$2', [parsed.recordedAt, delivery.id]);
      }

      if (newStatus !== delivery.delivery_status) {
        broadcastStatusChange(delivery.id, { delivery_id: Number(delivery.id), order_id: Number(delivery.order_id), status: newStatus });
      }

      let rerouted = false;
      if (consecutiveOffRoute >= 3 && (!delivery.route_updated_at || Date.now() - new Date(delivery.route_updated_at).getTime() >= 60000)) {
        const route = await getRoute(parsed.latitude, parsed.longitude, destLat, destLng);
        await pool.query(
          `UPDATE deliveries SET route_geometry=$1::jsonb,route_distance_meters=$2,route_duration_seconds=$3,route_updated_at=NOW(),route_state='ON_ROUTE',consecutive_off_route_updates=0,eta_minutes=$4,remaining_distance_km=$5 WHERE id=$6`,
          [JSON.stringify(route.geometry), route.distanceMeters, route.durationSeconds, Math.max(Math.ceil(route.durationSeconds / 60), 1), (route.distanceMeters / 1000).toFixed(2), delivery.id],
        );
        rerouted = true;
        broadcastRouteRerouted(delivery.id, { delivery_id: Number(delivery.id), order_id: Number(delivery.order_id), route_geometry: route.geometry, eta_minutes: Math.max(Math.ceil(route.durationSeconds / 60), 1), remaining_distance_km: (route.distanceMeters / 1000).toFixed(2), route_state: 'ON_ROUTE' });
      }

      broadcastLocationUpdate(delivery.id, {
        delivery_id: Number(delivery.id),
        order_id: Number(delivery.order_id),
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        speed: parsed.speed,
        heading: parsed.heading,
        accuracy: parsed.accuracy,
        eta_minutes: etaMinutes,
        remaining_distance_km: remainingDistKm.toFixed(2),
        route_state: rerouted ? 'ON_ROUTE' : routeState,
        recorded_at: parsed.recordedAt.toISOString(),
      });

      res.json({
        status: 'updated',
        delivery_id: delivery.id,
        eta_minutes: etaMinutes,
        remaining_distance_km: remainingDistKm.toFixed(2),
        route_state: rerouted ? 'ON_ROUTE' : routeState,
        delivery_status: newStatus,
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/deliveries/:id/tracking', authenticate, async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      if (!Number.isInteger(paramId) || paramId < 1) {
        return res.status(400).json({ message: 'Invalid delivery or order ID' });
      }

      const result = await pool.query(
        `SELECT d.*, 
                o.id AS order_id,
                o.user_id AS customer_id, 
                o.cake_name,
                o.delivery_address,
                u.name AS driver_name, 
                u.phone AS driver_phone
         FROM deliveries d
         JOIN orders o ON o.id = d.order_id
         LEFT JOIN users u ON u.id = d.assigned_partner_id
         WHERE d.id = $1 OR d.order_id = $1
         ORDER BY d.id DESC
         LIMIT 1`,
        [paramId],
      );

      const delivery = result.rows[0];
      if (!delivery) {
        return res.status(404).json({ message: 'Delivery tracking information not found' });
      }

      const isOwner = req.user.role === 'customer' && Number(delivery.customer_id) === Number(req.user.id);
      const isDriver = req.user.role === 'delivery_partner' && Number(delivery.assigned_partner_id) === Number(req.user.id);
      const isStaffOrAdmin = ['admin', 'staff'].includes(req.user.role);

      if (!isOwner && !isDriver && !isStaffOrAdmin) {
        return res.status(403).json({ message: 'Access denied to this delivery tracking details' });
      }

      const trackingActive = TRACKABLE_STATUSES.has(normalizeStatus(delivery.delivery_status));
      const safeLocation = trackingActive && delivery.current_latitude !== null ? {
        latitude: Number(delivery.current_latitude), longitude: Number(delivery.current_longitude),
        speed: Number(delivery.current_speed || 0), heading: Number(delivery.current_heading || 0),
        accuracy: Number(delivery.current_accuracy || 0), updated_at: delivery.last_location_at,
      } : null;

      res.json({
        ...delivery,
        tracking_active: trackingActive,
        driver: delivery.assigned_partner_id ? { id: Number(delivery.assigned_partner_id), name: delivery.driver_name, phone: delivery.driver_phone ? decryptPII(delivery.driver_phone) : null } : null,
        pickup: { latitude: Number(delivery.pickup_latitude || 8.5874), longitude: Number(delivery.pickup_longitude || 81.2152) },
        destination: { latitude: Number(delivery.destination_latitude ?? 8.5672), longitude: Number(delivery.destination_longitude ?? 81.2334), address: decryptPII(delivery.delivery_address) },
        current_location: safeLocation,
        route_geometry: trackingActive ? delivery.route_geometry : null,
        route_state: trackingActive ? delivery.route_state : null,
        destination_latitude: delivery.destination_latitude ?? 8.5672,
        destination_longitude: delivery.destination_longitude ?? 81.2334,
        delivery_address: decryptPII(delivery.delivery_address),
        driver_phone: delivery.driver_phone ? decryptPII(delivery.driver_phone) : null,
      });
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/deliveries/:id/arrived', authenticate, allowRoles('delivery_partner', 'admin', 'staff'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const found = await pool.query('SELECT * FROM deliveries WHERE id=$1 OR order_id=$1', [paramId]);
      const current = found.rows[0];
      if (!current) return res.status(404).json({ message: 'Delivery not found' });
      if (req.user.role === 'delivery_partner' && Number(current.assigned_partner_id) !== Number(req.user.id)) return res.status(403).json({ message: 'Not assigned to this delivery' });
      if (!canTransition(current.delivery_status, 'ARRIVED')) return res.status(409).json({ message: 'Delivery is not ready to be marked arrived' });
      if (current.current_latitude !== null && current.destination_latitude !== null && haversineMeters(Number(current.current_latitude), Number(current.current_longitude), Number(current.destination_latitude), Number(current.destination_longitude)) > 1000) return res.status(409).json({ message: 'Move closer to the delivery destination before marking arrived' });
      const result = await pool.query(
        `UPDATE deliveries 
         SET delivery_status = 'ARRIVED', arrived_at = NOW(), updated_at = NOW() 
         WHERE id = $1 RETURNING *`,
        [current.id],
      );
      if (!result.rows[0]) return res.status(404).json({ message: 'Delivery not found' });
      const delivery = result.rows[0];

      const order = await pool.query('SELECT user_id FROM orders WHERE id = $1', [delivery.order_id]);
      if (order.rows[0]) {
        await queueUserNotification(pool, order.rows[0].user_id, 'delivery-arrived', { orderId: Number(delivery.order_id) });
      }

      broadcastStatusChange(delivery.id, { delivery_id: Number(delivery.id), order_id: Number(delivery.order_id), status: 'ARRIVED' });
      res.json(delivery);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/deliveries/:id/complete', authenticate, allowRoles('delivery_partner', 'admin', 'staff'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const { proofSignature, proofPhoto } = req.body || {};

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const deliveryRes = await client.query('SELECT * FROM deliveries WHERE id = $1 OR order_id = $1 FOR UPDATE', [paramId]);
        const delivery = deliveryRes.rows[0];
        if (!delivery) {
          await client.query('ROLLBACK');
          return res.status(404).json({ message: 'Delivery not found' });
        }
        if (req.user.role === 'delivery_partner' && Number(delivery.assigned_partner_id) !== Number(req.user.id)) {
          await client.query('ROLLBACK');
          return res.status(403).json({ message: 'Not assigned to this delivery' });
        }
        if (!canTransition(delivery.delivery_status, 'DELIVERED')) {
          await client.query('ROLLBACK');
          return res.status(409).json({ message: 'Delivery must be arrived before completion' });
        }

        const updateDelivery = await client.query(
          `UPDATE deliveries 
           SET delivery_status = 'DELIVERED', 
               delivered_at = NOW(), 
               proof_signature = COALESCE($1, proof_signature),
               proof_photo = COALESCE($2, proof_photo),
               updated_at = NOW()
           WHERE id = $3 RETURNING *`,
          [proofSignature || null, proofPhoto || null, delivery.id],
        );

        await client.query(
          `UPDATE orders SET status = 'Completed', updated_at = NOW() WHERE id = $1`,
          [delivery.order_id],
        );

        await client.query('COMMIT');

        const updated = updateDelivery.rows[0];
        const order = await pool.query('SELECT user_id FROM orders WHERE id = $1', [updated.order_id]);
        if (order.rows[0]) {
          await queueUserNotification(pool, order.rows[0].user_id, 'delivery-delivered', { orderId: Number(updated.order_id) });
        }

        broadcastStatusChange(updated.id, { delivery_id: Number(updated.id), order_id: Number(updated.order_id), status: 'DELIVERED' });
        broadcastLocationUpdate(updated.id, { type: 'delivery:completed', delivery_id: Number(updated.id), order_id: Number(updated.order_id), recorded_at: new Date().toISOString() });
        res.json(updated);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/deliveries/:id/route', authenticate, async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const result = await pool.query(
        `SELECT d.id,d.order_id,d.delivery_status,d.route_geometry,d.route_distance_meters,d.route_duration_seconds,d.route_updated_at,o.user_id,d.assigned_partner_id
         FROM deliveries d JOIN orders o ON o.id=d.order_id WHERE d.id=$1 OR d.order_id=$1 LIMIT 1`,
        [paramId],
      );
      const delivery = result.rows[0];
      if (!delivery) return res.status(404).json({ message: 'Delivery not found' });
      const allowed = ['admin', 'staff'].includes(req.user.role) || (req.user.role === 'customer' && Number(delivery.user_id) === Number(req.user.id)) || (req.user.role === 'delivery_partner' && Number(delivery.assigned_partner_id) === Number(req.user.id));
      if (!allowed) return res.status(403).json({ message: 'Access denied to this route' });
      if (!TRACKABLE_STATUSES.has(normalizeStatus(delivery.delivery_status))) return res.json({ route_geometry: null, route_state: null });
      res.json({ route_geometry: delivery.route_geometry, route_distance_meters: delivery.route_distance_meters, route_duration_seconds: delivery.route_duration_seconds, route_updated_at: delivery.route_updated_at });
    } catch (error) { next(error); }
  });

  app.post('/api/deliveries/:id/cancel', authenticate, allowRoles('admin', 'staff'), async (req, res, next) => {
    try {
      const paramId = Number(req.params.id);
      const found = await pool.query('SELECT * FROM deliveries WHERE id=$1 OR order_id=$1', [paramId]);
      const delivery = found.rows[0];
      if (!delivery) return res.status(404).json({ message: 'Delivery not found' });
      if (!canTransition(delivery.delivery_status, 'CANCELLED')) return res.status(409).json({ message: 'Delivery cannot be cancelled in its current state' });
      const result = await pool.query("UPDATE deliveries SET delivery_status='CANCELLED',updated_at=NOW() WHERE id=$1 RETURNING *", [delivery.id]);
      await pool.query("UPDATE orders SET status='Cancelled',updated_at=NOW() WHERE id=$1", [delivery.order_id]);
      broadcastStatusChange(delivery.id, { delivery_id: Number(delivery.id), order_id: Number(delivery.order_id), status: 'CANCELLED' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/delivery-partner/tasks', authenticate, allowRoles('delivery_partner'), async (req, res, next) => {
    try {
      const clauses = ['d.assigned_partner_id=$1'];
      const values = [req.user.id];
      const add = (value) => { values.push(value); return `$${values.length}`; };
      const search = String(req.query.search || '').trim();
      if (search) {
        const token = `%${search.toLowerCase()}%`;
        const slot = add(token);
        const idNumber = Number(search);
        clauses.push(`(LOWER(o.cake_name) LIKE ${slot} OR LOWER(u.name) LIKE ${slot} OR LOWER(u.email) LIKE ${slot}${Number.isFinite(idNumber) ? ` OR o.id=${add(idNumber)}` : ''})`);
      }
      if (req.query.deliveryStatus) clauses.push(`d.delivery_status=${add(req.query.deliveryStatus)}`);
      const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
      const offset = Math.max(Number(req.query.offset) || 0, 0);
      const limitSlot = add(limit);
      const offsetSlot = add(offset);
      const result = await pool.query(
        `SELECT d.*,o.cake_name,o.amount,o.status AS order_status,o.payment_status,o.created_at,
                o.updated_at AS order_updated_at,o.delivery_address,u.name AS customer_name,u.email AS customer_email,
                COALESCE(NULLIF(o.customer_phone, ''), u.phone) AS customer_phone,
                cd.name AS design_name,COALESCE(o.design_snapshot, cd.specification) AS design_specification,COALESCE(o.price_breakdown, cd.price_breakdown) AS price_breakdown
         FROM deliveries d JOIN orders o ON o.id=d.order_id JOIN users u ON u.id=o.user_id
         LEFT JOIN cake_designs cd ON cd.id=o.design_id
         WHERE ${clauses.join(' AND ')} ORDER BY o.created_at DESC LIMIT ${limitSlot} OFFSET ${offsetSlot}`,
        values,
      );
      res.json(result.rows.map(task => ({
        ...task,
        delivery_address: decryptPII(task.delivery_address),
        customer_phone: decryptPII(task.customer_phone),
      })));
    } catch (error) { next(error); }
  });

  app.get('/api/delivery-partners', authenticate, allowRoles('admin', 'staff'), async (_req, res, next) => {
    try {
      const result = await pool.query("SELECT id,name,email FROM users WHERE role='delivery_partner' AND deleted_at IS NULL ORDER BY name");
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.get('/api/orders/:orderId/messages', authenticate, async (req, res, next) => {
    try {
      const allowed = await pool.query(
        `SELECT o.id FROM orders o LEFT JOIN deliveries d ON d.order_id=o.id WHERE o.id=$1 AND
         ($2 IN ('admin','staff') OR o.user_id=$3 OR d.assigned_partner_id=$3)`,
        [req.params.orderId, req.user.role, req.user.id],
      );
      if (!allowed.rows[0]) return res.status(404).json({ message: 'Order not found' });
      const result = await pool.query(
        `SELECT m.id,m.message,m.created_at,u.name AS sender_name,u.role AS sender_role
         FROM controlled_messages m JOIN users u ON u.id=m.sender_id WHERE m.order_id=$1 ORDER BY m.created_at`,
        [req.params.orderId],
      );
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.post('/api/orders/:orderId/messages', authenticate, async (req, res, next) => {
    try {
      const input = validate(v => validText(v.message, 1, 1000), req.body, res);
      if (!input) return;
      const allowed = await pool.query(
        `SELECT o.id FROM orders o LEFT JOIN deliveries d ON d.order_id=o.id WHERE o.id=$1 AND
         ($2 IN ('admin','staff') OR o.user_id=$3 OR d.assigned_partner_id=$3)`,
        [req.params.orderId, req.user.role, req.user.id],
      );
      if (!allowed.rows[0]) return res.status(404).json({ message: 'Order not found' });
      const result = await pool.query('INSERT INTO controlled_messages (order_id,sender_id,message) VALUES ($1,$2,$3) RETURNING *', [req.params.orderId, req.user.id, input.message]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post('/api/feedback', authenticate, allowRoles('customer'), async (req, res, next) => {
    try {
      const orderId = Number(req.body?.orderId);
      const rating = Number(req.body?.rating);
      const comments = typeof req.body?.comments === 'string' ? req.body.comments.trim() : '';

      if (!Number.isInteger(orderId) || orderId <= 0 || !Number.isInteger(rating) || rating < 1 || rating > 5 || comments.length > 2000) {
        return res.status(400).json({ message: 'Invalid request' });
      }
      const owned = await pool.query("SELECT id FROM orders WHERE id=$1 AND user_id=$2 AND status='Completed'", [orderId, req.user.id]);
      if (!owned.rows[0]) return res.status(400).json({ message: 'Feedback is available for completed orders' });
      const result = await pool.query(
        `INSERT INTO customer_feedback (user_id,order_id,rating,comments) VALUES ($1,$2,$3,$4)
         ON CONFLICT (user_id,order_id) DO UPDATE SET rating=EXCLUDED.rating,comments=EXCLUDED.comments,created_at=NOW() RETURNING *`,
        [req.user.id, orderId, rating, comments],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/rewards', authenticate, async (req, res, next) => {
    try {
      const result = await pool.query("SELECT COALESCE(SUM(amount),0)::float AS qualifying_spend FROM orders WHERE user_id=$1 AND status='Completed' AND payment_status='Paid'", [req.user.id]);
      const totals = await pool.query(
        `SELECT
           COALESCE(SUM(points) FILTER (WHERE transaction_type='Earn'),0)::int AS earned_points,
           COALESCE(SUM(points) FILTER (WHERE transaction_type='Redeem'),0)::int AS redeemed_points,
           COALESCE(SUM(points) FILTER (WHERE transaction_type='Adjust'),0)::int AS adjusted_points
         FROM loyalty_transactions WHERE user_id=$1`,
        [req.user.id],
      );
      const history = await pool.query('SELECT * FROM loyalty_transactions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.user.id]);
      const earned = totals.rows[0].earned_points;
      const redeemedPoints = totals.rows[0].redeemed_points;
      const adjustedPoints = totals.rows[0].adjusted_points;
      res.json({ qualifying_spend: result.rows[0].qualifying_spend, points: earned - redeemedPoints + adjustedPoints, earned_points: earned, redeemed_points: redeemedPoints, history: history.rows });
    } catch (error) { next(error); }
  });

  app.post('/api/rewards/redeem', authenticate, async (req, res, next) => {
    try {
      const points = Number(req.body?.points);
      if (!Number.isInteger(points) || points < 100) return res.status(400).json({ message: 'Redeem at least 100 points' });
      const balance = await pool.query(
        `SELECT COALESCE(SUM(CASE WHEN transaction_type='Redeem' THEN -points ELSE points END),0)::int AS points
         FROM loyalty_transactions WHERE user_id=$1`,
        [req.user.id],
      );
      if (balance.rows[0].points < points) return res.status(400).json({ message: 'Not enough Star Points' });
      const result = await pool.query("INSERT INTO loyalty_transactions (user_id,transaction_type,points,description) VALUES ($1,'Redeem',$2,'Customer reward redemption') RETURNING *", [req.user.id, points]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/recommendations', authenticate, async (req, res, next) => {
    try {
      const preferences = await pool.query('SELECT * FROM customer_preferences WHERE user_id=$1', [req.user.id]);
      const popular = await pool.query(
        `SELECT COALESCE(NULLIF(d.specification->>'occasion', ''), 'celebration') AS occasion,
                COALESCE(NULLIF(d.specification->>'filling', ''), 'vanilla') AS filling,
                COALESCE(NULLIF(d.specification->>'decoration', ''), 'pearls') AS decoration,
                COUNT(*)::int AS popularity
         FROM orders o JOIN cake_designs d ON d.id=o.design_id WHERE o.status<>'Cancelled'
         GROUP BY 1,2,3 ORDER BY popularity DESC LIMIT 6`,
      );
      const defaults = [
        { occasion: 'birthday', filling: 'chocolate', decoration: 'sprinkles', popularity: 0 },
        { occasion: 'wedding', filling: 'vanilla', decoration: 'flowers', popularity: 0 },
        { occasion: 'anniversary', filling: 'caramel', decoration: 'pearls', popularity: 0 },
      ];
      const rawRows = popular.rows.map((row) => ({
        occasion: row.occasion || 'celebration',
        filling: row.filling || 'vanilla',
        decoration: row.decoration || 'pearls',
        popularity: Number(row.popularity) || 0,
      }));
      const items = rawRows.length ? rawRows : defaults;
      const preferred = preferences.rows[0];
      items.sort((a, b) => Number(Boolean(preferred && a.occasion === preferred.preferred_occasion)) * -1 || b.popularity - a.popularity);
      res.json({ basis: popular.rows.length ? 'Order patterns and customer preferences' : 'Predefined popular cake rules', items });
    } catch (error) { next(error); }
  });

  app.get('/api/preferences', authenticate, async (req, res, next) => {
    try {
      const result = await pool.query('SELECT preferred_occasion,preferred_flavor,dietary_needs FROM customer_preferences WHERE user_id=$1', [req.user.id]);
      const preferences = result.rows[0] || {};
      res.json({ occasion: preferences.preferred_occasion || '', flavor: preferences.preferred_flavor || '', dietaryNeeds: preferences.dietary_needs || '' });
    } catch (error) { next(error); }
  });

  app.put('/api/preferences', authenticate, async (req, res, next) => {
    try {
      const input = validate(v => typeof v.occasion === 'string' && v.occasion.length <= 80 && typeof v.flavor === 'string' && v.flavor.length <= 80 && typeof v.dietaryNeeds === 'string' && v.dietaryNeeds.length <= 255, req.body, res);
      if (!input) return;
      const result = await pool.query(
        `INSERT INTO customer_preferences (user_id,preferred_occasion,preferred_flavor,dietary_needs)
         VALUES ($1,$2,$3,$4) ON CONFLICT (user_id) DO UPDATE SET preferred_occasion=$2,preferred_flavor=$3,dietary_needs=$4,updated_at=NOW() RETURNING *`,
        [req.user.id, input.occasion, input.flavor, input.dietaryNeeds],
      );
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.get('/api/admin/analytics', authenticate, allowRoles('admin'), async (_req, res, next) => {
    try {
      const [sales, statuses, popular, customers] = await Promise.all([
        pool.query(`SELECT TO_CHAR(DATE(created_at),'YYYY-MM-DD') AS label,SUM(amount)::float AS value FROM orders WHERE created_at>=NOW()-INTERVAL '30 days' GROUP BY DATE(created_at) ORDER BY DATE(created_at)`),
        pool.query('SELECT status AS label,COUNT(*)::int AS value FROM orders GROUP BY status ORDER BY status'),
        pool.query(`SELECT COALESCE(d.specification->>'occasion','Other') AS label,COUNT(*)::int AS value FROM orders o LEFT JOIN cake_designs d ON d.id=o.design_id GROUP BY 1 ORDER BY value DESC LIMIT 6`),
        pool.query("SELECT COUNT(*)::int AS total FROM users WHERE role='customer' AND deleted_at IS NULL"),
      ]);
      res.json({ sales: sales.rows, statuses: statuses.rows, popular: popular.rows, customers: customers.rows[0].total });
    } catch (error) { next(error); }
  });

  app.get('/api/admin/users', authenticate, allowRoles('admin'), async (_req, res, next) => {
    try {
      const result = await pool.query('SELECT id,name,email,role,created_at FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC');
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.patch('/api/admin/users/:id/role', authenticate, allowRoles('admin'), async (req, res, next) => {
    const targetId = parsePositiveInt(req.params.id);
    if (!targetId) return res.status(400).json({ message: 'Invalid user id' });
    const input = validate(v => ['customer', 'delivery_partner', 'staff', 'admin'].includes(v.role), req.body, res);
    if (!input) return;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const adminCountRes = await client.query(
        "SELECT id FROM users WHERE role = 'admin' AND deleted_at IS NULL FOR UPDATE"
      );
      const activeAdmins = adminCountRes.rows;

      const target = await client.query('SELECT id, role FROM users WHERE id = $1 AND deleted_at IS NULL', [targetId]);
      if (!target.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'User not found' });
      }

      if (target.rows[0].role === 'admin' && input.role !== 'admin') {
        const otherAdmins = activeAdmins.filter(u => Number(u.id) !== targetId);
        if (otherAdmins.length === 0) {
          await client.query('ROLLBACK');
          return res.status(409).json({ message: 'Cannot demote the sole active administrator' });
        }
      }

      const result = await client.query(
        'UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, email, role',
        [input.role, targetId],
      );
      await client.query('COMMIT');
      res.json(result.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      next(error);
    } finally {
      client.release();
    }
  });

  app.get('/api/admin/outbox', authenticate, allowRoles('admin'), async (_req, res, next) => {
    try {
      const result = await pool.query(`
        SELECT n.id, n.user_id, n.channel, n.recipient, n.template, n.payload,
               n.status, n.created_at, n.sent_at, n.attempts, n.next_attempt_at, n.last_error, n.processed_at,
               u.name AS user_name, u.email AS user_email
        FROM notification_outbox n
        LEFT JOIN users u ON u.id = n.user_id
        ORDER BY n.created_at DESC
        LIMIT 100
      `);
      res.json(result.rows.map(row => ({
        ...row,
        recipient: decryptPII(row.recipient),
      })));
    } catch (error) { next(error); }
  });

  app.get('/api/admin/pricing-rules', authenticate, allowRoles('admin'), async (_req, res, next) => {
    try {
      const result = await pool.query('SELECT id, category, label, amount, updated_at FROM pricing_rules ORDER BY category, id');
      res.json(result.rows);
    } catch (error) { next(error); }
  });

  app.put('/api/admin/pricing-rules', authenticate, allowRoles('admin'), async (req, res, next) => {
    try {
      const rules = req.body?.rules;
      if (!Array.isArray(rules)) {
        if (req.body?.id && req.body?.amount !== undefined) {
          const amt = Number(req.body.amount);
          if (!Number.isFinite(amt) || amt < 0) return res.status(400).json({ message: 'Invalid rule amount' });
          const updated = await pool.query('UPDATE pricing_rules SET amount=$1, updated_at=NOW() WHERE id=$2 RETURNING *', [amt, req.body.id]);
          return res.json(updated.rows[0]);
        }
        return res.status(400).json({ message: 'Invalid pricing rules payload' });
      }
      for (const r of rules) {
        const amt = Number(r.amount);
        if (r.id && Number.isFinite(amt) && amt >= 0) {
          await pool.query('UPDATE pricing_rules SET amount=$1, updated_at=NOW() WHERE id=$2', [amt, r.id]);
        }
      }
      const refreshed = await pool.query('SELECT id, category, label, amount, updated_at FROM pricing_rules ORDER BY category, id');
      res.json(refreshed.rows);
    } catch (error) { next(error); }
  });

  app.get('/api/admin/system-status', authenticate, allowRoles('admin'), async (_req, res, next) => {
    try {
      const ordersRes = await pool.query(`
        SELECT COUNT(*)::int AS total_orders,
               COUNT(*) FILTER (WHERE status='Pending')::int AS pending_orders,
               COUNT(*) FILTER (WHERE status='Processing')::int AS processing_orders,
               COUNT(*) FILTER (WHERE status='Completed')::int AS completed_orders,
               COUNT(*) FILTER (WHERE status='Cancelled')::int AS cancelled_orders
        FROM orders
      `);
      const deliveriesRes = await pool.query(`
        SELECT COUNT(*)::int AS total_deliveries,
               COUNT(*) FILTER (WHERE delivery_status IN ('OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'Out for delivery'))::int AS out_for_delivery,
               COUNT(*) FILTER (WHERE assigned_partner_id IS NULL AND delivery_status NOT IN ('DELIVERED', 'Delivered', 'CANCELLED'))::int AS unassigned
        FROM deliveries
      `);
      const outboxRes = await pool.query(`
        SELECT COUNT(*)::int AS total_notifications,
               COUNT(*) FILTER (WHERE status='Pending')::int AS pending_notifications,
               COUNT(*) FILTER (WHERE status='Sent')::int AS sent_notifications,
               COUNT(*) FILTER (WHERE status='Failed')::int AS failed_notifications
        FROM notification_outbox
      `);
      const usersRes = await pool.query(`
        SELECT COUNT(*)::int AS total_users,
               COUNT(*) FILTER (WHERE role='customer')::int AS customer_count,
               COUNT(*) FILTER (WHERE role='delivery_partner')::int AS delivery_partner_count,
               COUNT(*) FILTER (WHERE role='staff')::int AS staff_count,
               COUNT(*) FILTER (WHERE role='admin')::int AS admin_count
        FROM users WHERE deleted_at IS NULL
      `);
      res.json({
        database: {
          connected: true,
          totalConnections: pool.totalCount,
          idleConnections: pool.idleCount,
          waitingConnections: pool.waitingCount,
        },
        orders: ordersRes.rows[0],
        deliveries: deliveriesRes.rows[0],
        outbox: outboxRes.rows[0],
        users: usersRes.rows[0],
        server: {
          uptimeSeconds: Math.floor(process.uptime()),
          nodeVersion: process.version,
          memoryUsageMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        },
      });
    } catch (error) { next(error); }
  });

  registerChatbotRoutes(app);
  registerAssistantRoutes(app);

  app.use((error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ message: 'Unexpected server error' });
  });
  return app;
}

module.exports = { createApp, settleStripeCheckout };
