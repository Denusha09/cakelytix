CREATE INDEX IF NOT EXISTS cake_designs_template_id_idx ON cake_designs ((specification->'template'->>'id'));
CREATE INDEX IF NOT EXISTS orders_design_snapshot_template_id_idx ON orders ((design_snapshot->'template'->>'id'));
