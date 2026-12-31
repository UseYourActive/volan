-- A sold car leaves the list and keeps its history: when it was archived, empty while the car is in use.
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
