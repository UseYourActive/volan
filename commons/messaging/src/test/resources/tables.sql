CREATE TABLE t_outbox (
    position    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id    UUID        NOT NULL UNIQUE,
    type        VARCHAR(64) NOT NULL,
    event_key   VARCHAR(64) NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    request_id  VARCHAR(64),
    payload     TEXT        NOT NULL,
    sent_at     TIMESTAMPTZ,
    feed_number BIGINT UNIQUE
);
CREATE TABLE t_inbox (
    event_id   UUID PRIMARY KEY,
    handled_at TIMESTAMPTZ NOT NULL
);
