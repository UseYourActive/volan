-- What only one kind of paper has, so that the owner finds it without looking for the paper itself.
-- All may be empty: papers from before do not have them, and those of the other kinds never do.
-- One column per statement: the generator of the classes reads no other form with IF NOT EXISTS.
-- Insurance
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS insurer VARCHAR(80);
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS policy_number VARCHAR(40);
-- Inspection
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS inspection_result VARCHAR(20);
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS odometer_km INTEGER;
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS station VARCHAR(80);
-- Vignette. The time is that of Bulgaria, on the first day.
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS vignette_sort VARCHAR(10);
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS starts_at TIME;
-- Tax
ALTER TABLE t_paper ADD COLUMN IF NOT EXISTS tax_year INTEGER;
