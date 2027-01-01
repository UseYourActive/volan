-- The picture of a car. A table of its own, so that reading cars never reads a picture.
CREATE TABLE IF NOT EXISTS t_car_photo (
    -- The key, so a car has at most one picture. Deleted with the car, so no private picture stays behind.
    car_id   UUID PRIMARY KEY REFERENCES t_car (car_id) ON DELETE CASCADE,
    -- A new one for each stored picture: it tells a client whether it has to read the content again.
    photo_id UUID        NOT NULL,
    kind     VARCHAR(10) NOT NULL,
    -- Without hidden data such as the position where it was taken; the service removes it before.
    content  BYTEA       NOT NULL
);
