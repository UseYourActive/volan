-- What a workshop asks for (make, model, year) and what decides the unit of a fill (fuel).
-- All may be empty: cars from before do not have them, and nobody has to give them.
-- One column per statement: the generator of the classes reads no other form with IF NOT EXISTS.
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS make VARCHAR(40);
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS model VARCHAR(40);
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS model_year INTEGER;
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS fuel VARCHAR(10);
