-- The place of an event in the order in which other services read: see docs/decisions/0007 of the project.
-- "position" cannot be that: it is given before the transaction ends, so a slow change would appear behind a reader
-- that has already passed. Empty until the sender of the service gives it, after the change. The version before this
-- one does not know the column and leaves it empty too.
ALTER TABLE t_outbox ADD COLUMN IF NOT EXISTS feed_number BIGINT;
