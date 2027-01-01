-- Finds the fills of an import, also when it is deleted. Alone in its script, because CONCURRENTLY needs that.
-- The generator of the classes cannot read CONCURRENTLY together with IF NOT EXISTS, so it is hidden from it.
CREATE INDEX /* [jooq ignore start] */ CONCURRENTLY /* [jooq ignore stop] */ IF NOT EXISTS idx_t_fill_import
    ON t_fill (import_id);
