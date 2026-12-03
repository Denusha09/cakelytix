ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS price_breakdown JSONB NOT NULL DEFAULT '{"currency":"LKR","items":[],"total":0}'::JSONB;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS design_snapshot JSONB;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS price_breakdown JSONB NOT NULL DEFAULT '{"currency":"LKR","items":[],"total":0}'::JSONB;

CREATE INDEX IF NOT EXISTS cake_designs_schema_version_idx ON cake_designs ((specification->>'schemaVersion'));
CREATE INDEX IF NOT EXISTS orders_design_snapshot_schema_version_idx ON orders ((design_snapshot->>'schemaVersion'));
