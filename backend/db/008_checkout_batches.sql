-- Migration 008: model one Stripe Checkout Session as one checkout batch linked to many orders.
CREATE TABLE IF NOT EXISTS checkout_batches (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL,
  checkout_session_id VARCHAR(255) UNIQUE,
  payment_id BIGINT REFERENCES payments(id) ON DELETE SET NULL,
  cart_signature VARCHAR(128) NOT NULL,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency CHAR(3) NOT NULL DEFAULT 'LKR',
  status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Paid','Failed','Refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS checkout_batch_orders (
  checkout_batch_id BIGINT NOT NULL REFERENCES checkout_batches(id) ON DELETE CASCADE,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  design_id BIGINT NOT NULL REFERENCES cake_designs(id) ON DELETE RESTRICT,
  PRIMARY KEY (checkout_batch_id, order_id),
  UNIQUE (order_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS checkout_batches_pending_signature_idx
  ON checkout_batches(user_id, provider, cart_signature)
  WHERE status = 'Pending';

CREATE INDEX IF NOT EXISTS checkout_batch_orders_order_id_idx ON checkout_batch_orders(order_id);

-- Convert any existing duplicated Stripe checkout-session payments into batch relations.
-- Orders and payments are preserved; duplicate session references are cleared from secondary
-- payment rows so each Stripe session has one authoritative payment record.
WITH duplicate_sessions AS (
  SELECT checkout_session_id
  FROM payments
  WHERE provider='stripe' AND checkout_session_id IS NOT NULL
  GROUP BY checkout_session_id
  HAVING COUNT(*) > 1
),
ranked AS (
  SELECT p.*, o.user_id, o.design_id,
         ROW_NUMBER() OVER (PARTITION BY p.checkout_session_id ORDER BY p.id) AS rn,
         SUM(p.amount) OVER (PARTITION BY p.checkout_session_id) AS total_amount
  FROM payments p
  JOIN orders o ON o.id=p.order_id
  JOIN duplicate_sessions d ON d.checkout_session_id=p.checkout_session_id
),
inserted_batches AS (
  INSERT INTO checkout_batches (user_id,provider,checkout_session_id,payment_id,cart_signature,amount,currency,status,paid_at)
  SELECT user_id,'stripe',checkout_session_id,id,'legacy-' || checkout_session_id,total_amount,currency,status,paid_at
  FROM ranked
  WHERE rn=1
  ON CONFLICT (checkout_session_id) DO NOTHING
  RETURNING id,checkout_session_id
)
INSERT INTO checkout_batch_orders (checkout_batch_id,order_id,design_id)
SELECT b.id,r.order_id,r.design_id
FROM ranked r
JOIN checkout_batches b ON b.checkout_session_id=r.checkout_session_id
ON CONFLICT DO NOTHING;

UPDATE payments p
SET checkout_session_id=NULL, provider_reference=NULL, updated_at=NOW()
FROM (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY checkout_session_id ORDER BY id) AS rn
  FROM payments
  WHERE provider='stripe' AND checkout_session_id IS NOT NULL
) ranked
WHERE p.id=ranked.id AND ranked.rn > 1;
