-- Migration 005: additive live delivery MVP fields and indexes.
-- Apply manually after reviewing; this migration is intentionally not run by the assistant.
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS destination_instructions TEXT NOT NULL DEFAULT '';
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS current_latitude DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS current_longitude DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS current_accuracy DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS current_speed DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS current_heading DOUBLE PRECISION;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS last_location_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS route_distance_meters INTEGER;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS route_duration_seconds INTEGER;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS route_updated_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS route_state VARCHAR(24) NOT NULL DEFAULT 'ON_ROUTE';
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS consecutive_off_route_updates INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS nearby_notified_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS location_history_at TIMESTAMPTZ;
ALTER TABLE deliveries DROP CONSTRAINT IF EXISTS deliveries_delivery_status_check;
ALTER TABLE deliveries ADD CONSTRAINT deliveries_delivery_status_check CHECK (delivery_status IN (
  'PLACED','CONFIRMED','PREPARING','READY_FOR_PICKUP','ASSIGNED_TO_DRIVER','PICKED_UP','OUT_FOR_DELIVERY','NEAR_CUSTOMER','ARRIVED','DELIVERED','CANCELLED','DELIVERY_FAILED',
  'Preparing','Ready','Out for delivery','Delivered'
));
DO $$
DECLARE
  existing_definition TEXT;
BEGIN
  SELECT pg_get_constraintdef(oid)
  INTO existing_definition
  FROM pg_constraint
  WHERE conrelid = 'deliveries'::regclass
    AND conname = 'deliveries_route_state_check';

  IF existing_definition IS NULL THEN
    ALTER TABLE deliveries ADD CONSTRAINT deliveries_route_state_check CHECK (route_state IN ('ON_ROUTE','POSSIBLY_OFF_ROUTE','REROUTING'));
  ELSIF existing_definition NOT LIKE '%ON_ROUTE%'
    OR existing_definition NOT LIKE '%POSSIBLY_OFF_ROUTE%'
    OR existing_definition NOT LIKE '%REROUTING%' THEN
    RAISE EXCEPTION 'Existing deliveries_route_state_check definition is incompatible: %', existing_definition;
  END IF;
END $$;

DO $$
DECLARE
  existing_definition TEXT;
BEGIN
  SELECT pg_get_constraintdef(oid)
  INTO existing_definition
  FROM pg_constraint
  WHERE conrelid = 'deliveries'::regclass
    AND conname = 'deliveries_coordinates_check';

  IF existing_definition IS NULL THEN
    ALTER TABLE deliveries ADD CONSTRAINT deliveries_coordinates_check CHECK (
      (destination_latitude IS NULL OR destination_latitude BETWEEN -90 AND 90) AND
      (destination_longitude IS NULL OR destination_longitude BETWEEN -180 AND 180) AND
      (current_latitude IS NULL OR current_latitude BETWEEN -90 AND 90) AND
      (current_longitude IS NULL OR current_longitude BETWEEN -180 AND 180)
    );
  ELSIF existing_definition NOT LIKE '%destination_latitude%'
    OR existing_definition NOT LIKE '%destination_longitude%'
    OR existing_definition NOT LIKE '%current_latitude%'
    OR existing_definition NOT LIKE '%current_longitude%' THEN
    RAISE EXCEPTION 'Existing deliveries_coordinates_check definition is incompatible: %', existing_definition;
  END IF;
END $$;

ALTER TABLE delivery_locations ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
DO $$
DECLARE
  existing_definition TEXT;
BEGIN
  SELECT pg_get_constraintdef(oid)
  INTO existing_definition
  FROM pg_constraint
  WHERE conrelid = 'delivery_locations'::regclass
    AND conname = 'delivery_locations_coordinates_check';

  IF existing_definition IS NULL THEN
    ALTER TABLE delivery_locations ADD CONSTRAINT delivery_locations_coordinates_check CHECK (
      latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180 AND
      (accuracy IS NULL OR accuracy BETWEEN 0 AND 1000) AND
      (speed IS NULL OR speed BETWEEN 0 AND 100)
    );
  ELSIF existing_definition NOT LIKE '%latitude%'
    OR existing_definition NOT LIKE '%longitude%'
    OR existing_definition NOT LIKE '%accuracy%'
    OR existing_definition NOT LIKE '%speed%' THEN
    RAISE EXCEPTION 'Existing delivery_locations_coordinates_check definition is incompatible: %', existing_definition;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS deliveries_tracking_status_idx ON deliveries (delivery_status, last_location_at);
CREATE INDEX IF NOT EXISTS deliveries_order_driver_idx ON deliveries (order_id, assigned_partner_id);
