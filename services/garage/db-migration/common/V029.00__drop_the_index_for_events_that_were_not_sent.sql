-- Waiting means "without a number" now, so V028.00 takes the place of this index. The version before this one still asks
-- for events that were not sent: without the index it reads the whole table, until it is replaced.
-- The generator of the classes never saw this index, see V002.00, so this is hidden from it too.
/* [jooq ignore start] */
DROP INDEX CONCURRENTLY IF EXISTS idx_t_outbox_waiting;
/* [jooq ignore stop] */
