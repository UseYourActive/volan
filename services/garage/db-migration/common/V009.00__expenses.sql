-- What was spent on a car besides fuel and papers: repairs and maintenance are its service history.
CREATE TABLE IF NOT EXISTS t_expense (
    expense_id      UUID PRIMARY KEY,
    -- Grows with every expense: the order of those on the same day.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    -- Whose expense it is, the car says. A car deleted for good takes its expenses along.
    car_id          UUID         NOT NULL REFERENCES t_car (car_id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64)  NOT NULL,
    kind            VARCHAR(20)  NOT NULL,
    spent_on        DATE         NOT NULL,
    total_cents     INTEGER      NOT NULL,
    title           VARCHAR(100) NOT NULL,
    odometer_km     INTEGER,
    workshop        VARCHAR(80),
    note            VARCHAR(1000),
    CONSTRAINT uq_t_expense_key UNIQUE (car_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_t_expense_car ON t_expense (car_id, spent_on, position);
