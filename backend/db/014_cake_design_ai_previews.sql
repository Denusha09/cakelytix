-- 014_cake_design_ai_previews.sql
-- Adds AI realistic preview storage, design hash tracking, and preview history

ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS design_hash VARCHAR(64);
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_image_url TEXT;
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_thumbnail_url TEXT;
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_prompt TEXT;
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_status VARCHAR(30) NOT NULL DEFAULT 'not_generated';
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_error_category VARCHAR(60);
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_metadata JSONB NOT NULL DEFAULT '{}'::JSONB;
ALTER TABLE cake_designs ADD COLUMN IF NOT EXISTS preview_generated_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS cake_design_previews (
  id BIGSERIAL PRIMARY KEY,
  design_id BIGINT NOT NULL REFERENCES cake_designs(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  design_hash VARCHAR(64) NOT NULL,
  image_url TEXT NOT NULL,
  thumbnail_url TEXT,
  prompt TEXT NOT NULL,
  provider VARCHAR(60) NOT NULL DEFAULT 'gemini',
  model_name VARCHAR(120) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'ready',
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cake_designs_hash_idx ON cake_designs (design_hash);
CREATE INDEX IF NOT EXISTS cake_designs_preview_status_idx ON cake_designs (preview_status);
CREATE INDEX IF NOT EXISTS cake_design_previews_design_id_idx ON cake_design_previews (design_id);
CREATE INDEX IF NOT EXISTS cake_design_previews_user_id_idx ON cake_design_previews (user_id);
