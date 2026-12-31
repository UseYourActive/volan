-- Where the phones of a person are reached, so that a message can wake them up.
CREATE TABLE IF NOT EXISTS t_phone (
    -- Made by the app.
    phone_id UUID PRIMARY KEY,
    -- The claim "sub" of the token, as in t_car.
    owner_id VARCHAR(255)  NOT NULL,
    -- The registration token of Google. Whoever has it and our key can write to this phone: never into a log.
    address  VARCHAR(4096) NOT NULL,
    seen_at  TIMESTAMPTZ   NOT NULL
    -- [jooq ignore start]
    ,
    -- One address, one phone. Not UNIQUE: its index refuses values above 2,704 bytes, a hash takes all of them.
    CONSTRAINT uq_t_phone_address EXCLUDE USING hash (address WITH =)
    -- [jooq ignore stop]
);
CREATE INDEX IF NOT EXISTS idx_t_phone_owner ON t_phone (owner_id, seen_at);
