-- Who may read which car, and as what: its owner, or somebody whose sharing is in use. One place answers it, in one query with the cars.
CREATE OR REPLACE VIEW v_car_reader AS
SELECT car_id, owner_id AS person_id, CAST('OWNER' AS VARCHAR(10)) AS car_right
FROM t_car
UNION ALL
-- A code that nobody has used has no person, so it opens nothing.
SELECT car_id, person_id, share_right AS car_right
FROM t_car_share
WHERE person_id IS NOT NULL AND ended_at IS NULL;
