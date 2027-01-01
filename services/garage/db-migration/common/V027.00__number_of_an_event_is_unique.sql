-- No two events have the same number; it also finds the largest one. Alone in its script, because CONCURRENTLY needs that.
-- The generator of the classes cannot read CONCURRENTLY together with IF NOT EXISTS, so it is hidden from it.
CREATE UNIQUE INDEX /* [jooq ignore start] */ CONCURRENTLY /* [jooq ignore stop] */ IF NOT EXISTS uq_t_outbox_feed_number
    ON t_outbox (feed_number);
