-- The cars of people: papers, fuel and costs will hang on them.
CREATE TABLE IF NOT EXISTS t_car (
    car_id          UUID PRIMARY KEY,
    -- Grows with every car: the pages of the list are cut by it.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    -- The claim "sub" of the token, never a name or an address: those can change.
    owner_id        VARCHAR(255) NOT NULL,
    idempotency_key VARCHAR(64)  NOT NULL,
    name            VARCHAR(60)  NOT NULL,
    plate           VARCHAR(12),
    created_at      TIMESTAMPTZ  NOT NULL,
    -- Two clicks at the same moment: the slower one meets this.
    CONSTRAINT uq_t_car_key UNIQUE (owner_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_t_car_owner ON t_car (owner_id, position);
