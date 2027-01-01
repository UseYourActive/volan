-- The sender asks every second which events have no number yet, so it may not read the others.
-- The generator of the classes cannot read an index with a condition, so it is hidden from it.
/* [jooq ignore start] */
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_t_outbox_without_number ON t_outbox (position) WHERE feed_number IS NULL;
/* [jooq ignore stop] */
