-- Whether a person wants to be told about reminders on their phones. Whoever has no row never chose, and is told.
CREATE TABLE IF NOT EXISTS t_phone_messages (
    -- The claim sub. A table of its own and not a column of t_phone: the choice is for all phones of the person, also for the next one.
    person_id VARCHAR(255) PRIMARY KEY,
    wanted    BOOLEAN NOT NULL
);
