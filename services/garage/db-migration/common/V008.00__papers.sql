-- What ends for a car on a day: insurance, inspection, vignette and tax. Reminders will need these days.
CREATE TABLE IF NOT EXISTS t_paper (
    paper_id        UUID PRIMARY KEY,
    -- Grows with every paper: of those that end on the same day the one added last counts.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    -- Whose paper it is, the car says. A car deleted for good takes its papers along.
    car_id          UUID        NOT NULL REFERENCES t_car (car_id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64) NOT NULL,
    kind            VARCHAR(10) NOT NULL,
    valid_from      DATE        NOT NULL,
    -- The last day it is good, for tax the last day to pay.
    valid_until     DATE        NOT NULL,
    price_cents     INTEGER,
    note            VARCHAR(200),
    CONSTRAINT uq_t_paper_key UNIQUE (car_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_t_paper_car ON t_paper (car_id, valid_until, position);
