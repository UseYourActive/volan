-- Events are saved with the change they tell about and sent afterwards; handled ones are remembered.
CREATE TABLE IF NOT EXISTS t_outbox (
    position    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    UUID        NOT NULL UNIQUE,
    type        VARCHAR(64) NOT NULL,
    event_key   VARCHAR(64) NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    request_id  VARCHAR(64),
    payload     TEXT        NOT NULL,
    sent_at     TIMESTAMPTZ
);
-- The sender asks every second, so it may not read the sent ones.
-- [jooq ignore start]
CREATE INDEX IF NOT EXISTS idx_t_outbox_waiting ON t_outbox (position) WHERE sent_at IS NULL;
-- [jooq ignore stop]

CREATE TABLE IF NOT EXISTS t_inbox (
    event_id   UUID PRIMARY KEY,
    handled_at TIMESTAMPTZ NOT NULL
);
