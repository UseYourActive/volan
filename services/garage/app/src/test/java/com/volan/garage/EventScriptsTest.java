package com.volan.garage;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.ScriptSettings;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.jooq.DSLContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The scripts about events, in a schema of its own, so the tables of the other tests stay as they
 * are.
 */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class EventScriptsTest {

  private static final String SCHEMA = "with_events";
  private static final String CAR = "11111111-1111-1111-1111-111111111111";
  private static final String NO_CAR = "22222222-2222-2222-2222-222222222222";
  private static final String EVENTS = "SELECT * FROM with_events.t_outbox ORDER BY position";

  @Inject DataSource source;
  @Inject DSLContext db;

  @BeforeEach
  @AfterEach
  void removeTheSchema() {
    db.execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
  }

  @Test
  void anEmptyDatabaseGetsThemAll() {
    migrateTo("latest");

    assertThat(db.fetch(EVENTS)).isEmpty();
    assertThat(
            db.fetch(
                    "SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid"
                        + " WHERE i.indrelid = 'with_events.t_outbox'::regclass AND i.indisvalid")
                .getValues(0, String.class))
        .contains("uq_t_outbox_feed_number", "idx_t_outbox_without_number")
        .doesNotContain("idx_t_outbox_waiting");
  }

  @Test
  void eventsFromBeforeStayAsTheyAreAndHaveNoNumber() {
    migrateTo("025.00");
    addACar(CAR);
    addAnEvent("CarAdded", CAR, true);
    addAnEvent("CarArchived", CAR, false);
    addAnEvent("ReminderDue", NO_CAR, true);
    final List<Map<String, Object>> before = db.fetch(EVENTS).intoMaps();

    migrateTo("latest");

    final List<Map<String, Object>> after = db.fetch(EVENTS).intoMaps();
    assertThat(after).hasSize(3).allSatisfy(row -> assertThat(row).containsKey("feed_number"));
    after.forEach(row -> assertThat(row.remove("feed_number")).isNull());
    assertThat(after).isEqualTo(before);
  }

  @Test
  void eventsOfACarThatWasDeletedBeforeGoToo() {
    migrateTo("025.00");
    addACar(CAR);
    addAnEvent("CarAdded", CAR, true);
    addAnEvent("CarAdded", NO_CAR, true);

    migrateTo("latest");

    assertThat(db.fetch(EVENTS).getValues("event_key", String.class)).containsExactly(CAR);
  }

  private void addACar(final String carId) {
    db.execute(
        "INSERT INTO with_events.t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " VALUES (?::uuid, 'anna', 'click-0001', 'Made-up car', now())",
        carId);
  }

  private void addAnEvent(final String type, final String key, final boolean sent) {
    db.execute(
        "INSERT INTO with_events.t_outbox"
            + " (event_id, type, event_key, occurred_at, payload, sent_at)"
            + " VALUES (gen_random_uuid(), ?, ?, now(), '{}', "
            + "CASE WHEN ? THEN now() END)",
        type,
        key,
        sent);
  }

  private void migrateTo(final String version) {
    ScriptSettings.flyway()
        .dataSource(source)
        .schemas(SCHEMA)
        .locations("filesystem:../db-migration/common")
        .target(version)
        .load()
        .migrate();
  }
}
