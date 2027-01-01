package com.volan.garage;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.ScriptSettings;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.OffsetDateTime;
import javax.sql.DataSource;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The script about the times of reminders, in a schema of its own: the other tests change the
 * moment that it writes.
 */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ReminderScriptsTest {

  private static final String SCHEMA = "with_reminder_times";

  @Inject DataSource source;
  @Inject DSLContext db;

  @BeforeEach
  @AfterEach
  void removeTheSchema() {
    db.execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
  }

  @Test
  void theTwoWeeksAreAddedAtTheMomentOfTheScriptAndNobodyHasChosen() {
    final Instant before = Instant.now().minusSeconds(60);

    ScriptSettings.flyway()
        .dataSource(source)
        .schemas(SCHEMA)
        .locations("filesystem:../db-migration/common")
        .load()
        .migrate();

    final Record added =
        db.fetchSingle("SELECT days, added_at FROM with_reminder_times.t_reminder_time_added");
    assertThat(added.get("days")).isEqualTo(14);
    assertThat(added.get("added_at", OffsetDateTime.class).toInstant())
        .isBetween(before, Instant.now().plusSeconds(60));
    assertThat(db.fetch("SELECT * FROM with_reminder_times.t_reminder_choice")).isEmpty();
  }
}
