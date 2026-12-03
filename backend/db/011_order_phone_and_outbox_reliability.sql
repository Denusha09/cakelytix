-- Migration 011: Order customer phone snapshot and notification outbox reliability tracking.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone TEXT;
ALTER TABLE checkout_batches ADD COLUMN IF NOT EXISTS customer_phone TEXT;

ALTER TABLE notification_outbox ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE notification_outbox ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE notification_outbox ADD COLUMN IF NOT EXISTS last_error TEXT;
ALTER TABLE notification_outbox ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS notification_outbox_retry_idx
  ON notification_outbox (status, next_attempt_at)
  WHERE status IN ('Pending', 'Failed');
