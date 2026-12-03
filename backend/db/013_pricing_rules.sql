-- Migration 013: Admin dynamic pricing rules engine
CREATE TABLE IF NOT EXISTS pricing_rules (
  id VARCHAR(50) PRIMARY KEY,
  category VARCHAR(50) NOT NULL,
  label VARCHAR(100) NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO pricing_rules (id, category, label, amount) VALUES
  ('base_tier_cost', 'tier', 'Base Tier Cost (LKR)', 1200.00),
  ('tier_labour_cost', 'tier', 'Additional Tier Labour (LKR)', 600.00),
  ('square_shape_markup', 'shape', 'Square Shape Surcharge (LKR)', 350.00),
  ('heart_shape_markup', 'shape', 'Heart Shape Surcharge (LKR)', 500.00),
  ('eggless_dietary_markup', 'dietary', 'Eggless Dietary Surcharge (LKR)', 500.00),
  ('nut_free_dietary_markup', 'dietary', 'Nut-Free Dietary Surcharge (LKR)', 400.00),
  ('gluten_free_dietary_markup', 'dietary', 'Gluten-Free Dietary Surcharge (LKR)', 750.00),
  ('custom_topper_markup', 'topper', 'Custom Topper / Piping Wording (LKR)', 250.00),
  ('surface_image_markup', 'surface', 'Surface Image Print Surcharge (LKR)', 600.00),
  ('fondant_finish_markup', 'frosting', 'Fondant Premium Coating (LKR)', 800.00)
ON CONFLICT (id) DO NOTHING;
