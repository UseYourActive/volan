-- Many fills taken over from another app at once: an import knows which ones, so that it can be repeated and taken back.
CREATE TABLE IF NOT EXISTS t_import (
    import_id       UUID PRIMARY KEY,
    -- Grows with every import: their order.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    -- Whose import it is, the car says. A car deleted for good takes its imports along.
    car_id          UUID        NOT NULL REFERENCES t_car (car_id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64) NOT NULL,
    kind            VARCHAR(20) NOT NULL,
    -- SHA-256 of what was sent: tells a repeated click from another import with a reused key.
    content_hash    VARCHAR(64) NOT NULL,
    imported_at     TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_t_import_key UNIQUE (car_id, idempotency_key)
);
-- Empty for a fill that was typed. An import that is deleted takes its fills along.
-- Two steps, because the generator of the classes cannot read a reference together with IF NOT EXISTS.
ALTER TABLE t_fill ADD COLUMN IF NOT EXISTS import_id UUID;
ALTER TABLE t_fill DROP CONSTRAINT IF EXISTS fk_t_fill_import;
ALTER TABLE t_fill ADD CONSTRAINT fk_t_fill_import
    FOREIGN KEY (import_id) REFERENCES t_import (import_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_t_fill_import ON t_fill (import_id);
