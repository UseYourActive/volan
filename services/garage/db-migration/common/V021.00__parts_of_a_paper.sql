-- The days on which the parts of an insurance or a tax are due, and which are paid: each is a deadline of its own.
CREATE TABLE IF NOT EXISTS t_paper_payment (
    -- Whose part it is, the paper says. A deleted paper takes its parts along.
    paper_id UUID    NOT NULL REFERENCES t_paper (paper_id) ON DELETE CASCADE,
    due_on   DATE    NOT NULL,
    paid     BOOLEAN NOT NULL,
    PRIMARY KEY (paper_id, due_on)
);
