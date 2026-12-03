-- Migration 012: Bakery inventory management and order kitchen preparation stages
CREATE TABLE IF NOT EXISTS bakery_inventory (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  category VARCHAR(50) NOT NULL,
  quantity NUMERIC(10, 2) NOT NULL DEFAULT 0,
  unit VARCHAR(20) NOT NULL,
  min_threshold NUMERIC(10, 2) NOT NULL DEFAULT 5,
  last_restocked_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS bakery_inventory_category_idx ON bakery_inventory (category);

-- Seed standard initial bakery inventory items
INSERT INTO bakery_inventory (name, category, quantity, unit, min_threshold)
VALUES
  ('Superfine Wheat Cake Flour', 'baking', 65.00, 'kg', 20.00),
  ('Pure Unsalted Dairy Butter', 'dairy', 24.00, 'kg', 12.00),
  ('Belgian Dutch-Processed Cocoa', 'baking', 11.00, 'kg', 6.00),
  ('White Fondant & Icing Sugar', 'icing', 18.00, 'kg', 10.00),
  ('Heavy Cream & Mascarpone', 'dairy', 15.00, 'liters', 8.00),
  ('Bakery Delivery Boxes', 'packaging', 28.00, 'pcs', 15.00),
  ('Dowel Rods & Cake Drums', 'packaging', 38.00, 'pcs', 20.00),
  ('Pure Madagascar Vanilla Extract', 'baking', 3.50, 'liters', 1.50),
  ('24K Edible Gold & Silver Leaf', 'decorations', 45.00, 'sheets', 20.00),
  ('Celebration Candles & Sticks', 'decorations', 70.00, 'packs', 30.00)
ON CONFLICT (name) DO NOTHING;

-- Add kitchen preparation stage flags to orders table
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_stage_1 BOOLEAN DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_stage_2 BOOLEAN DEFAULT false;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_stage_3 BOOLEAN DEFAULT false;
