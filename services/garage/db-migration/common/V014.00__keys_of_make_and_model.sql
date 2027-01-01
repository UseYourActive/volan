-- Which entries of t_make and t_model a car has, so that what belongs to a model is found by more than a typed name.
-- Both may be empty: cars from before do not have them, and a typed name that is not in the list never does.
-- make and model are still written, with the names of the list: the version before this one reads only them.
-- No foreign key: that version also changes make without the key, and nothing in the lists is ever removed.
-- One column per statement: the generator of the classes reads no other form with IF NOT EXISTS.
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS make_key VARCHAR(40);
ALTER TABLE t_car ADD COLUMN IF NOT EXISTS model_key VARCHAR(40);
