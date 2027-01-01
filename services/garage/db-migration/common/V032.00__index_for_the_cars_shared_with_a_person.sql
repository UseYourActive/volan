-- Finds the cars that are shared with a person, for their list. Alone in its script, because CONCURRENTLY needs that.
-- The generator of the classes cannot read CONCURRENTLY together with IF NOT EXISTS, so it is hidden from it.
CREATE INDEX /* [jooq ignore start] */ CONCURRENTLY /* [jooq ignore stop] */ IF NOT EXISTS idx_t_car_share_person
    ON t_car_share (person_id) WHERE ended_at IS NULL;
