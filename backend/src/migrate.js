require('dotenv').config();
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const pool = require('./db');

const MIGRATION_LOCK_KEY = 827451906;

const EXPECTED_SCHEMA = {
  '001_initial.sql': {
    tables: [
      'users',
      'cake_designs',
      'cart_items',
      'orders',
      'deliveries',
      'crm_notes',
      'payments',
      'notification_outbox',
      'password_reset_tokens',
      'loyalty_transactions',
      'customer_preferences',
      'customer_feedback',
      'controlled_messages',
    ],
    columns: [
      'users.consent_at',
      'users.recommendation_opt_in',
      'users.deleted_at',
      'deliveries.assigned_partner_id',
      'deliveries.simulated_latitude',
      'deliveries.simulated_longitude',
    ],
    constraints: ['users.users_role_check'],
    indexes: [
      'orders_user_id_idx',
      'cart_items_user_id_idx',
      'orders_status_idx',
      'payments_order_id_idx',
      'payments_order_unique_idx',
      'notification_outbox_status_idx',
      'password_reset_tokens_user_id_idx',
      'loyalty_transactions_user_id_idx',
      'loyalty_earn_order_idx',
      'loyalty_adjust_order_idx',
      'feedback_user_id_idx',
      'feedback_user_order_idx',
      'messages_order_id_idx',
      'deliveries_partner_idx',
    ],
    definitions: [
      { constraint: 'users.users_role_check', includes: ['customer', 'delivery_partner', 'staff', 'admin'] },
    ],
  },
  '002_cake_design_v2.sql': {
    columns: ['cake_designs.price_breakdown', 'orders.design_snapshot', 'orders.price_breakdown'],
    indexes: ['cake_designs_schema_version_idx', 'orders_design_snapshot_schema_version_idx'],
  },
  '003_cake_template_models.sql': {
    indexes: ['cake_designs_template_id_idx', 'orders_design_snapshot_template_id_idx'],
  },
  '004_delivery_tracking.sql': {
    tables: ['delivery_locations'],
    columns: [
      'deliveries.pickup_latitude',
      'deliveries.pickup_longitude',
      'deliveries.destination_latitude',
      'deliveries.destination_longitude',
      'deliveries.eta_minutes',
      'deliveries.remaining_distance_km',
      'deliveries.route_geometry',
      'deliveries.started_at',
      'deliveries.arrived_at',
      'deliveries.delivered_at',
      'deliveries.proof_signature',
      'deliveries.proof_photo',
    ],
    indexes: ['delivery_locations_delivery_recorded_idx'],
    definitions: [
      { constraint: 'deliveries.deliveries_delivery_status_check', includes: ['PLACED', 'DELIVERED', 'Out for delivery'] },
    ],
  },
  '005_live_delivery_mvp.sql': {
    columns: [
      'deliveries.destination_instructions',
      'deliveries.current_latitude',
      'deliveries.current_longitude',
      'deliveries.current_accuracy',
      'deliveries.current_speed',
      'deliveries.current_heading',
      'deliveries.last_location_at',
      'deliveries.route_distance_meters',
      'deliveries.route_duration_seconds',
      'deliveries.route_updated_at',
      'deliveries.route_state',
      'deliveries.consecutive_off_route_updates',
      'deliveries.nearby_notified_at',
      'deliveries.location_history_at',
      'delivery_locations.created_at',
    ],
    constraints: [
      'deliveries.deliveries_delivery_status_check',
      'deliveries.deliveries_route_state_check',
      'deliveries.deliveries_coordinates_check',
      'delivery_locations.delivery_locations_coordinates_check',
    ],
    indexes: ['deliveries_tracking_status_idx', 'deliveries_order_driver_idx'],
    definitions: [
      {
        constraint: 'deliveries.deliveries_delivery_status_check',
        includes: ['DELIVERY_FAILED', 'NEAR_CUSTOMER', 'Out for delivery'],
      },
      {
        constraint: 'deliveries.deliveries_route_state_check',
        includes: ['ON_ROUTE', 'POSSIBLY_OFF_ROUTE', 'REROUTING'],
      },
      {
        constraint: 'deliveries.deliveries_coordinates_check',
        includes: ['destination_latitude', 'destination_longitude', 'current_latitude', 'current_longitude'],
      },
      {
        constraint: 'delivery_locations.delivery_locations_coordinates_check',
        includes: ['latitude', 'longitude', 'accuracy', 'speed'],
      },
    ],
  },
  '006_stripe_checkout.sql': {
    tables: ['stripe_webhook_events'],
    columns: ['payments.checkout_session_id', 'payments.payment_intent_id', 'payments.paid_at'],
    constraints: ['stripe_webhook_events.stripe_webhook_events_stripe_event_id_key'],
    indexes: ['payments_checkout_session_unique_idx', 'payments_payment_intent_unique_idx'],
    definitions: [
      { constraint: 'stripe_webhook_events.stripe_webhook_events_stripe_event_id_key', includes: ['UNIQUE'] },
    ],
  },
  '007_stripe_multi_order_session.sql': {
    indexes: ['payments_checkout_session_idx'],
  },
  '008_checkout_batches.sql': {
    tables: ['checkout_batches', 'checkout_batch_orders'],
    indexes: ['payments_checkout_session_idx', 'checkout_batches_pending_signature_idx', 'checkout_batch_orders_order_id_idx'],
  },
  '009_notification_sms_dedupe.sql': {
    columns: ['notification_outbox.dedupe_key'],
    indexes: ['notification_outbox_dedupe_key_idx'],
  },
  '010_users_phone_encrypted_text.sql': {
    columns: ['users.phone'],
    columnTypes: {
      'users.phone': 'text',
    },
  },
  '011_order_phone_and_outbox_reliability.sql': {
    columns: [
      'orders.customer_phone',
      'checkout_batches.customer_phone',
      'notification_outbox.attempts',
      'notification_outbox.next_attempt_at',
      'notification_outbox.last_error',
      'notification_outbox.processed_at',
    ],
    indexes: ['notification_outbox_retry_idx'],
  },
  '012_bakery_inventory_and_production_stages.sql': {
    tables: ['bakery_inventory'],
    columns: [
      'bakery_inventory.id',
      'bakery_inventory.name',
      'bakery_inventory.category',
      'bakery_inventory.quantity',
      'bakery_inventory.unit',
      'bakery_inventory.min_threshold',
      'bakery_inventory.last_restocked_at',
      'bakery_inventory.created_at',
      'bakery_inventory.updated_at',
      'orders.kitchen_stage_1',
      'orders.kitchen_stage_2',
      'orders.kitchen_stage_3',
    ],
    indexes: ['bakery_inventory_category_idx'],
  },
  '013_pricing_rules.sql': {
    tables: ['pricing_rules'],
    columns: ['pricing_rules.id', 'pricing_rules.category', 'pricing_rules.label', 'pricing_rules.amount'],
  },
  '014_cake_design_ai_previews.sql': {
    tables: ['cake_design_previews'],
    columns: [
      'cake_designs.design_hash',
      'cake_designs.preview_image_url',
      'cake_designs.preview_thumbnail_url',
      'cake_designs.preview_prompt',
      'cake_designs.preview_status',
      'cake_designs.preview_error_category',
      'cake_designs.preview_metadata',
      'cake_designs.preview_generated_at',
      'cake_design_previews.id',
      'cake_design_previews.design_id',
      'cake_design_previews.user_id',
      'cake_design_previews.design_hash',
      'cake_design_previews.image_url',
      'cake_design_previews.thumbnail_url',
      'cake_design_previews.prompt',
      'cake_design_previews.provider',
      'cake_design_previews.model_name',
      'cake_design_previews.status',
      'cake_design_previews.metadata',
      'cake_design_previews.created_at',
    ],
    indexes: [
      'cake_designs_hash_idx',
      'cake_designs_preview_status_idx',
      'cake_design_previews_design_id_idx',
      'cake_design_previews_user_id_idx',
    ],
  },
  '015_cake_catalogue_and_gallery.sql': {
    tables: ['product_cakes', 'cake_gallery_items'],
    columns: [
      'product_cakes.id',
      'product_cakes.name',
      'product_cakes.slug',
      'product_cakes.description',
      'product_cakes.category',
      'product_cakes.occasion',
      'product_cakes.price',
      'product_cakes.serves',
      'product_cakes.tag',
      'product_cakes.image_url',
      'product_cakes.thumbnail_url',
      'product_cakes.colors',
      'product_cakes.preset',
      'product_cakes.is_available',
      'product_cakes.is_featured',
      'product_cakes.status',
      'product_cakes.display_order',
      'product_cakes.created_by_user_id',
      'product_cakes.created_at',
      'product_cakes.updated_at',
      'product_cakes.deleted_at',
      'cake_gallery_items.id',
      'cake_gallery_items.source_type',
      'cake_gallery_items.design_id',
      'cake_gallery_items.submitted_by_user_id',
      'cake_gallery_items.created_by_admin_id',
      'cake_gallery_items.title',
      'cake_gallery_items.category',
      'cake_gallery_items.occasion',
      'cake_gallery_items.short_description',
      'cake_gallery_items.image_url',
      'cake_gallery_items.thumbnail_url',
      'cake_gallery_items.status',
      'cake_gallery_items.customer_consent_at',
      'cake_gallery_items.submitted_at',
      'cake_gallery_items.reviewed_by_user_id',
      'cake_gallery_items.reviewed_at',
      'cake_gallery_items.rejection_reason',
      'cake_gallery_items.published_at',
      'cake_gallery_items.display_order',
      'cake_gallery_items.featured',
      'cake_gallery_items.created_at',
      'cake_gallery_items.updated_at',
      'cake_gallery_items.deleted_at',
    ],
    indexes: [
      'product_cakes_status_idx',
      'product_cakes_featured_idx',
      'product_cakes_occasion_idx',
      'product_cakes_display_order_idx',
      'cake_gallery_items_status_idx',
      'cake_gallery_items_featured_idx',
      'cake_gallery_items_display_order_idx',
      'cake_gallery_items_design_id_idx',
      'cake_gallery_items_active_submission_idx',
    ],
    constraints: ['product_cakes.product_cakes_slug_unique'],
  },
};

function checksum(sql) {
  return crypto.createHash('sha256').update(sql).digest('hex');
}

async function collectSchemaState(client) {
  const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
  const columns = await client.query("SELECT table_name || '.' || column_name AS name, data_type FROM information_schema.columns WHERE table_schema='public'");
  const constraints = await client.query(`
    SELECT c.conrelid::regclass::text || '.' || c.conname AS name,
           pg_get_constraintdef(c.oid) AS definition
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE n.nspname = 'public'
  `);
  const indexes = await client.query("SELECT indexname FROM pg_indexes WHERE schemaname='public'");

  return {
    tables: new Set(tables.rows.map((row) => row.table_name)),
    columns: new Set(columns.rows.map((row) => row.name)),
    columnTypes: new Map(columns.rows.map((row) => [row.name, row.data_type])),
    constraints: new Map(constraints.rows.map((row) => [row.name, row.definition])),
    indexes: new Set(indexes.rows.map((row) => row.indexname)),
  };
}

function checkExpectedSchema(filename, state) {
  const expected = EXPECTED_SCHEMA[filename];
  if (!expected) return { applied: false, missing: [`No baseline verifier for ${filename}`], mismatches: [] };

  const missing = [];
  const mismatches = [];
  for (const table of expected.tables || []) if (!state.tables.has(table)) missing.push(`table ${table}`);
  for (const column of expected.columns || []) if (!state.columns.has(column)) missing.push(`column ${column}`);
  for (const [column, dataType] of Object.entries(expected.columnTypes || {})) {
    if (!state.columns.has(column)) {
      missing.push(`column ${column}`);
    } else if (state.columnTypes.get(column) !== dataType) {
      mismatches.push(`${column} expected ${dataType} but found ${state.columnTypes.get(column)}`);
    }
  }
  for (const constraint of expected.constraints || []) if (!state.constraints.has(constraint)) missing.push(`constraint ${constraint}`);
  for (const index of expected.indexes || []) if (!state.indexes.has(index)) missing.push(`index ${index}`);

  for (const item of expected.definitions || []) {
    const definition = state.constraints.get(item.constraint);
    if (!definition) {
      missing.push(`constraint ${item.constraint}`);
      continue;
    }
    for (const token of item.includes) {
      if (!definition.includes(token)) mismatches.push(`${item.constraint} missing ${token}`);
    }
  }

  return {
    applied: missing.length === 0 && mismatches.length === 0,
    missing,
    mismatches,
  };
}

async function migrate() {
  const dir = path.join(__dirname, '..', 'db');
  const files = (await fs.readdir(dir)).filter((file) => file.endsWith('.sql')).sort();
  const client = await pool.connect();
  let lockAcquired = false;

  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_KEY]);
    lockAcquired = true;

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename VARCHAR(255) PRIMARY KEY,
        checksum VARCHAR(128) NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const applied = await client.query('SELECT filename, checksum FROM schema_migrations ORDER BY filename');
    const appliedByFilename = new Map(applied.rows.map((row) => [row.filename, row.checksum]));

    for (const file of files) {
      const sql = await fs.readFile(path.join(dir, file), 'utf8');
      const hash = checksum(sql);
      const recorded = appliedByFilename.get(file);

      if (recorded) {
        if (recorded !== hash) {
          const state = await collectSchemaState(client);
          const baseline = checkExpectedSchema(file, state);
          if (!baseline.applied) {
            throw new Error(`Migration ${file} was already applied with a different checksum.`);
          }
          await client.query('UPDATE schema_migrations SET checksum=$1, applied_at=NOW() WHERE filename=$2', [hash, file]);
          appliedByFilename.set(file, hash);
          console.log(`Repaired checksum for ${file}; expected schema already exists.`);
          continue;
        }
        console.log(`Skipping ${file}; already applied.`);
        continue;
      }

      const state = await collectSchemaState(client);
      const baseline = checkExpectedSchema(file, state);
      if (baseline.applied) {
        await client.query(
          'INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2) ON CONFLICT (filename) DO NOTHING',
          [file, hash],
        );
        appliedByFilename.set(file, hash);
        console.log(`Baselined ${file}; expected schema already exists.`);
        continue;
      }

      if (baseline.mismatches.length) {
        console.log(`Repairing ${file}; schema exists but differs: ${baseline.mismatches.join('; ')}.`);
      } else {
        console.log(`Applying ${file}.`);
      }

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)', [file, hash]);
        await client.query('COMMIT');
        appliedByFilename.set(file, hash);
        console.log(`Applied ${file}.`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    console.log('Database migration complete');
  } finally {
    if (lockAcquired) {
      await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_KEY]).catch(() => {});
    }
    client.release();
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error(error);
  pool.end().catch(() => {});
  process.exitCode = 1;
});
