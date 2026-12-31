-- The makes and models a car can have, so that people choose them and do not type them.
CREATE TABLE IF NOT EXISTS t_make (
    -- Small Latin letters, digits and single hyphens. It is kept with cars, so it never changes.
    make_key     VARCHAR(40) PRIMARY KEY,
    name         VARCHAR(40) NOT NULL,
    -- What people also type: the Bulgarian name and usual short forms.
    search_names VARCHAR(40) ARRAY NOT NULL,
    -- The number of the entry in Wikidata, where there is one.
    wikidata_id  VARCHAR(12)
);
CREATE TABLE IF NOT EXISTS t_model (
    make_key     VARCHAR(40) NOT NULL REFERENCES t_make (make_key),
    -- Unique within its make, and it never changes either.
    model_key    VARCHAR(40) NOT NULL,
    name         VARCHAR(40) NOT NULL,
    search_names VARCHAR(40) ARRAY NOT NULL,
    wikidata_id  VARCHAR(12),
    CONSTRAINT pk_t_model PRIMARY KEY (make_key, model_key)
);
