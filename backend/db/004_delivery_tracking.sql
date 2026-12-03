-- Migration 004: End-to-end real-time live delivery tracking, telemetry audit, and route geometry schema

-- 1. Alter deliveries table for pickup/destination coordinates, metrics, route geometry, timestamps, and proof
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS pickup_latitude DOUBLE PRECISION DEFAULT 8.5874;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS pickup_longitude DOUBLE PRECISION DEFAULT 81.2152;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS destination_latitude DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS destination_longitude DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS eta_minutes INTEGER;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS remaining_distance_km NUMERIC(6, 2);
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS route_geometry JSONB;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS proof_signature TEXT;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS proof_photo TEXT;

-- Update check constraint to support full delivery lifecycle state pipeline
ALTER TABLE deliveries DROP CONSTRAINT IF EXISTS deliveries_delivery_status_check;
ALTER TABLE deliveries ADD CONSTRAINT deliveries_delivery_status_check CHECK (
  delivery_status IN (
    'PLACED', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP',
    'ASSIGNED_TO_DRIVER', 'PICKED_UP', 'OUT_FOR_DELIVERY',
    'NEAR_CUSTOMER', 'ARRIVED', 'DELIVERED', 'CANCELLED',
    -- Legacy camel/title case status values for backwards compatibility
    'Preparing', 'Ready', 'Out for delivery', 'Delivered'
  )
);

-- Update existing default delivery records with initial coordinates if null
UPDATE deliveries SET
  pickup_latitude = COALESCE(pickup_latitude, 8.5874),
  pickup_longitude = COALESCE(pickup_longitude, 81.2152),
  destination_latitude = COALESCE(destination_latitude, 8.5672),
  destination_longitude = COALESCE(destination_longitude, 81.2334)
WHERE destination_latitude IS NULL;

-- 2. Historical GPS breadcrumb audit log table
CREATE TABLE IF NOT EXISTS delivery_locations (
  id BIGSERIAL PRIMARY KEY,
  delivery_id BIGINT NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  driver_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION,
  speed DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS delivery_locations_delivery_recorded_idx ON delivery_locations (delivery_id, recorded_at DESC);
