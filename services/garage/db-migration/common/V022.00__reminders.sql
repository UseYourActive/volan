-- Which reminder was made for which deadline of a paper, so that each one is made once.
CREATE TABLE IF NOT EXISTS t_reminder (
    reminder_id UUID PRIMARY KEY,
    -- The car of the paper, which never changes: it says whose reminder it is.
    car_id      UUID        NOT NULL,
    -- A deleted paper takes its reminders along.
    paper_id    UUID        NOT NULL REFERENCES t_paper (paper_id) ON DELETE CASCADE,
    -- The deadline: END or PAYMENT, and its day. No foreign key to the part, because changing a paper writes its parts anew.
    reason      VARCHAR(10) NOT NULL,
    due_on      DATE        NOT NULL,
    -- So many days before the deadline it was due to be made, as the setting GARAGE_REMINDER_DAYS says.
    step        INTEGER     NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL,
    -- Empty until its owner has seen it.
    seen_at     TIMESTAMPTZ,
    CONSTRAINT uq_t_reminder_step UNIQUE (paper_id, reason, due_on, step)
);
