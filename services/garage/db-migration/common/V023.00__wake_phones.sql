-- Which phones still have to be told to look, so that no message to Google is lost and none is sent inside a transaction.
CREATE TABLE IF NOT EXISTS t_wake (
    wake_id       UUID PRIMARY KEY,
    -- No foreign key: a row whose phone is gone is deleted at its turn, and making a reminder waits for no phone.
    phone_id      UUID         NOT NULL,
    -- Whose phone it was then: when somebody else has it now, nothing is sent.
    owner_id      VARCHAR(255) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL,
    -- Nobody tries before this moment. Whoever tries moves it on first, so that no other copy of the service takes the same row.
    next_try_at   TIMESTAMPTZ  NOT NULL,
    tries         INTEGER      NOT NULL DEFAULT 0,
    -- The first failure since Google last took any message; empty when there was none.
    failing_since TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_t_wake_next ON t_wake (next_try_at);
