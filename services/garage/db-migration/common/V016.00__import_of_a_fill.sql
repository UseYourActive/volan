-- Which import a fill came with; empty for one that was typed. An import that is deleted takes its fills along.
ALTER TABLE t_fill ADD COLUMN IF NOT EXISTS import_id UUID;
-- NOT VALID: the fills that exist are read in the next script, which does not block writing. New ones are checked at once.
-- The generator of the classes cannot read these two words, so they are hidden from it.
ALTER TABLE t_fill ADD CONSTRAINT fk_t_fill_import
    FOREIGN KEY (import_id) REFERENCES t_import (import_id) ON DELETE CASCADE
    /* [jooq ignore start] */ NOT VALID /* [jooq ignore stop] */;
