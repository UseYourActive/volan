-- Photos and PDFs of papers, fills and expenses. Files are in the database, so its nightly copy has them too.
CREATE TABLE IF NOT EXISTS t_attachment (
    attachment_id   UUID PRIMARY KEY,
    -- Grows with every attachment: the order of the list and where a page continues.
    position        BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    -- Whose attachment it is, the car says.
    car_id          UUID        NOT NULL REFERENCES t_car (car_id) ON DELETE CASCADE,
    -- What it belongs to, exactly one of the three. Deleted with it, so no private file stays behind.
    paper_id        UUID REFERENCES t_paper (paper_id) ON DELETE CASCADE,
    fill_id         UUID REFERENCES t_fill (fill_id) ON DELETE CASCADE,
    expense_id      UUID REFERENCES t_expense (expense_id) ON DELETE CASCADE,
    idempotency_key VARCHAR(64) NOT NULL,
    kind            VARCHAR(10) NOT NULL,
    -- Empty when none was sent; the answers then make one from kind and day.
    name            VARCHAR(100),
    size_bytes      INTEGER     NOT NULL,
    -- Tells a repeated upload from another file without reading the content.
    content_sha256  VARCHAR(64) NOT NULL,
    added_at        TIMESTAMPTZ NOT NULL,
    content         BYTEA       NOT NULL,
    -- [jooq ignore start]
    CONSTRAINT ck_t_attachment_one_entry CHECK (num_nonnulls(paper_id, fill_id, expense_id) = 1),
    -- [jooq ignore stop]
    CONSTRAINT uq_t_attachment_key UNIQUE (car_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_t_attachment_car ON t_attachment (car_id, position);
-- For the attachments of one entry, and for deleting them with it.
CREATE INDEX IF NOT EXISTS idx_t_attachment_paper ON t_attachment (paper_id);
CREATE INDEX IF NOT EXISTS idx_t_attachment_fill ON t_attachment (fill_id);
CREATE INDEX IF NOT EXISTS idx_t_attachment_expense ON t_attachment (expense_id);
