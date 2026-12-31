-- What was filled into a car, when and at how many kilometres: the consumption is calculated from it.
CREATE TABLE IF NOT EXISTS t_fill (
    fill_id         UUID PRIMARY KEY,
    -- Grows with every fill: the order of those with the same day and kilometres.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    -- Whose fill it is, the car says. A car deleted for good takes its fills along.
    car_id          UUID        NOT NULL REFERENCES t_car (car_id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64) NOT NULL,
    filled_on       DATE        NOT NULL,
    odometer_km     INTEGER     NOT NULL,
    fuel            VARCHAR(10) NOT NULL,
    -- Thousandths of a litre, a kilogram or a kWh; the fuel decides which.
    amount_milli    INTEGER     NOT NULL,
    total_cents     INTEGER     NOT NULL,
    is_full         BOOLEAN     NOT NULL,
    missed_before   BOOLEAN     NOT NULL,
    CONSTRAINT uq_t_fill_key UNIQUE (car_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_t_fill_car ON t_fill (car_id, filled_on, odometer_km, position);
