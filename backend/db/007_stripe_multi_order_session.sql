-- Migration 007: allow one Stripe Checkout Session to settle multiple order payment rows.
-- Apply manually after reviewing; this migration is additive/corrective and is not destructive to payment data.
DROP INDEX IF EXISTS payments_checkout_session_unique_idx;
CREATE INDEX IF NOT EXISTS payments_checkout_session_idx ON payments(checkout_session_id) WHERE checkout_session_id IS NOT NULL;
