-- Events about a car are kept as long as the car, because a new reader learns from them which cars there are. They hold
-- whose car it is, so they go with it. A trigger and no foreign key: t_outbox has events of any kind, and its key is a
-- text. It also works when somebody deletes the car by hand.
-- The generator of the classes cannot read triggers, so all of it is hidden from it.
-- [jooq ignore start]
CREATE OR REPLACE FUNCTION delete_events_of_car() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM t_outbox WHERE event_key = OLD.car_id::text;
    RETURN NULL;
END
$$;
CREATE OR REPLACE TRIGGER trg_t_car_delete_events AFTER DELETE ON t_car
    FOR EACH ROW EXECUTE FUNCTION delete_events_of_car();

-- Cars that were deleted before there was the trigger: nothing would ever remove their events. Until this script ends
-- nobody can add, change or delete a car, because creating the trigger locks the table, so none is missed.
DELETE FROM t_outbox
WHERE type IN ('CarAdded', 'CarChanged', 'CarArchived', 'CarRestored')
  AND NOT EXISTS (SELECT 1 FROM t_car WHERE t_car.car_id::text = t_outbox.event_key);
-- [jooq ignore stop]
