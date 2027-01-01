-- Each person switches the times of reminders on and off. Since when a time is on is kept too, so that one that is new is not made up for a deadline that was announced before.

-- When a time was added to those that are on for whoever never chose. A time without a row was there from the beginning.
-- Whoever adds a time to the setting GARAGE_REMINDER_DAYS later adds its row in a script of its own.
CREATE TABLE IF NOT EXISTS t_reminder_time_added (
    -- So many days before the deadline.
    days     INTEGER PRIMARY KEY,
    added_at TIMESTAMPTZ NOT NULL
);

-- The two weeks are new. 30, 7 and 1 days were there from the beginning.
/* [jooq ignore start] */
INSERT INTO t_reminder_time_added (days, added_at) VALUES (14, now()) ON CONFLICT DO NOTHING;
/* [jooq ignore stop] */

-- Who ever chose, also when every time is off: otherwise that would look like somebody who never chose.
CREATE TABLE IF NOT EXISTS t_reminder_choice (
    -- The claim "sub" of the token
    owner_id VARCHAR(255) PRIMARY KEY
);

-- The times that are on for somebody who chose. One that is off has no row.
CREATE TABLE IF NOT EXISTS t_reminder_choice_time (
    owner_id VARCHAR(255) NOT NULL REFERENCES t_reminder_choice (owner_id) ON DELETE CASCADE,
    days     INTEGER      NOT NULL,
    -- Empty when it was on from the beginning.
    on_since TIMESTAMPTZ,
    PRIMARY KEY (owner_id, days)
);
