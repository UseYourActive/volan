-- With whom the owner of a car shares it, and the codes that wait for somebody.
CREATE TABLE IF NOT EXISTS t_car_share (
    share_id        UUID PRIMARY KEY,
    car_id          UUID         NOT NULL REFERENCES t_car (car_id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64)  NOT NULL,
    -- What the owner calls the person on this car. Personal: never into a log.
    name            VARCHAR(60)  NOT NULL,
    -- READ or ADD. "right" is a word of SQL.
    share_right     VARCHAR(10)  NOT NULL,
    -- The SHA-256 of the code. The code itself is kept nowhere.
    code_hash       VARCHAR(64)  NOT NULL,
    -- From this moment on the code does not work. It says nothing about the time after the car was taken over.
    expires_at      TIMESTAMPTZ  NOT NULL,
    -- The claim "sub" of the person who has the car. Empty, like taken_at, until somebody uses the code.
    person_id       VARCHAR(255),
    taken_at        TIMESTAMPTZ,
    -- Empty while the person has the car. The row stays after the end, because entries will show the name.
    ended_at        TIMESTAMPTZ,
    CONSTRAINT uq_t_car_share_idempotency_key UNIQUE (car_id, idempotency_key),
    CONSTRAINT uq_t_car_share_code UNIQUE (code_hash)
);
-- A person has a car once. Two codes used at the same moment wait for the lock of the car; this is the second guard.
CREATE UNIQUE INDEX IF NOT EXISTS uq_t_car_share_person ON t_car_share (car_id, person_id) WHERE ended_at IS NULL;
