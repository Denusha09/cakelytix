-- 015_cake_catalogue_and_gallery.sql
-- Separate systems for Product Cakes (commercial storefront catalogue) and Cake Inspiration Gallery

CREATE TABLE IF NOT EXISTS product_cakes (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT 'birthday',
  occasion VARCHAR(80) NOT NULL DEFAULT 'birthday',
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  serves VARCHAR(50) NOT NULL DEFAULT '10-14',
  tag VARCHAR(50) NOT NULL DEFAULT '',
  image_url TEXT,
  thumbnail_url TEXT,
  colors JSONB NOT NULL DEFAULT '[]',
  preset JSONB NOT NULL DEFAULT '{}',
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT product_cakes_slug_unique UNIQUE (slug)
);

CREATE INDEX IF NOT EXISTS product_cakes_status_idx ON product_cakes(status);
CREATE INDEX IF NOT EXISTS product_cakes_featured_idx ON product_cakes(is_featured);
CREATE INDEX IF NOT EXISTS product_cakes_occasion_idx ON product_cakes(occasion);
CREATE INDEX IF NOT EXISTS product_cakes_display_order_idx ON product_cakes(display_order);

CREATE TABLE IF NOT EXISTS cake_gallery_items (
  id BIGSERIAL PRIMARY KEY,
  source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('customer_design', 'admin_design')),
  design_id BIGINT REFERENCES cake_designs(id) ON DELETE SET NULL,
  submitted_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_by_admin_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  title VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'custom',
  occasion VARCHAR(80) NOT NULL DEFAULT 'celebration',
  short_description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  thumbnail_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'published', 'rejected', 'withdrawn', 'unpublished')),
  customer_consent_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  published_at TIMESTAMPTZ,
  display_order INTEGER NOT NULL DEFAULT 0,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT gallery_customer_design_req CHECK (
    (source_type = 'customer_design' AND design_id IS NOT NULL) OR
    (source_type = 'admin_design')
  )
);

CREATE INDEX IF NOT EXISTS cake_gallery_items_status_idx ON cake_gallery_items(status);
CREATE INDEX IF NOT EXISTS cake_gallery_items_featured_idx ON cake_gallery_items(featured);
CREATE INDEX IF NOT EXISTS cake_gallery_items_display_order_idx ON cake_gallery_items(display_order);
CREATE INDEX IF NOT EXISTS cake_gallery_items_design_id_idx ON cake_gallery_items(design_id);
CREATE UNIQUE INDEX IF NOT EXISTS cake_gallery_items_active_submission_idx ON cake_gallery_items(design_id) WHERE status IN ('submitted', 'approved', 'published');

-- Seed the initial 6 predefined product cakes with legitimate text, prices and metadata.
-- image_url is explicitly set to NULL until individual administrator-uploaded photos are assigned.
INSERT INTO product_cakes (name, slug, description, category, occasion, price, serves, tag, image_url, colors, preset, is_available, is_featured, status, display_order)
VALUES
  (
    'Blush Birthday Rosette',
    'blush-birthday',
    'Pink wild strawberry cream, rosette piping, cherry detail, and birthday candles for a sweet celebration table.',
    'birthday',
    'birthday',
    6800.00,
    '10-14',
    'Best seller',
    NULL,
    '["#f472b6", "#fff7ed", "#dc2626"]'::jsonb,
    '{"size": "8", "tiers": 2, "shape": "round", "message": ""}'::jsonb,
    TRUE,
    TRUE,
    'published',
    1
  ),
  (
    'Ivory Wedding Pearl',
    'ivory-wedding',
    'A tall ivory pearl-finish wedding cake with florals, gold accents, and a graceful reception look.',
    'wedding',
    'wedding',
    14500.00,
    '24-36',
    'Premium',
    NULL,
    '["#fff7ed", "#d4a03a", "#fafafa"]'::jsonb,
    '{"size": "10", "tiers": 3, "shape": "round"}'::jsonb,
    TRUE,
    TRUE,
    'published',
    2
  ),
  (
    'Chocolate Graduation Drip',
    'choco-graduation',
    'Deep chocolate layers, gold-leaf mood, cocoa drip detail, and a graduation cap topper.',
    'graduation',
    'graduation',
    9200.00,
    '18-24',
    'Rich cocoa',
    NULL,
    '["#78350f", "#eab308", "#3d2314"]'::jsonb,
    '{"size": "10", "tiers": 2, "shape": "hexagon"}'::jsonb,
    TRUE,
    TRUE,
    'published',
    3
  ),
  (
    'Mint Baby Shower Bloom',
    'mint-baby',
    'Mint swirl frosting, strawberry filling, soft florals, and a pastel baby shower finish.',
    'baby-shower',
    'baby-shower',
    7600.00,
    '10-14',
    'Gentle',
    NULL,
    '["#86efac", "#f9a8d4", "#ffffff"]'::jsonb,
    '{"size": "8", "tiers": 2, "shape": "oval"}'::jsonb,
    TRUE,
    TRUE,
    'published',
    4
  ),
  (
    'Lavender Heart Anniversary',
    'heart-anniversary',
    'Heart-shaped lavender berry cake with pearl accents, ribbon piping, and warm romantic lighting.',
    'anniversary',
    'anniversary',
    8200.00,
    '10-14',
    'Romantic',
    NULL,
    '["#c084fc", "#d4a03a", "#ffffff"]'::jsonb,
    '{"size": "8", "tiers": 2, "shape": "heart"}'::jsonb,
    TRUE,
    TRUE,
    'published',
    5
  ),
  (
    'Classic Corporate Square',
    'corporate-square',
    'Modern square vanilla cake with mirror-glaze finish for office events, launches, and team wins.',
    'corporate',
    'corporate',
    7000.00,
    '18-24',
    'Clean finish',
    NULL,
    '["#fef08a", "#4a7c59", "#ffffff"]'::jsonb,
    '{"size": "10", "tiers": 1, "shape": "square"}'::jsonb,
    TRUE,
    TRUE,
    'published',
    6
  )
ON CONFLICT (slug) DO NOTHING;
