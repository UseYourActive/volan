package com.volan.garage;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.ScriptSettings;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import javax.sql.DataSource;
import org.jooq.DSLContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * The tables of the example, orders and their items, are gone after all scripts. In a schema of its
 * own, so the tables of the other tests stay as they are.
 */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ExampleTablesTest {

  private static final String SCHEMA = "with_example";
  private static final String EVERYWHERE = "filesystem:../db-migration/common";
  private static final String WITH_SAMPLES = EVERYWHERE + ",filesystem:../db-migration/local";

  @Inject DataSource source;
  @Inject DSLContext db;

  @BeforeEach
  @AfterEach
  void removeTheSchema() {
    db.execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
  }

  @ParameterizedTest
  @ValueSource(strings = {EVERYWHERE, WITH_SAMPLES})
  void anEmptyDatabaseEndsWithoutThem(final String locations) {
    migrateTo("latest", locations);

    assertThat(tables()).contains("t_car").noneMatch(name -> name.contains("order"));
  }

  @ParameterizedTest
  @ValueSource(strings = {EVERYWHERE, WITH_SAMPLES})
  void aDatabaseOfTheVersionBeforeLosesOnlyThem(final String locations) {
    migrateTo("012.00", locations);
    final List<String> before = tables();
    assertThat(before).filteredOn(name -> name.contains("order")).hasSize(2);

    migrateTo("013.00", locations);

    assertThat(tables())
        .containsExactlyElementsOf(
            before.stream().filter(name -> !name.contains("order")).toList());
  }

  private void migrateTo(final String version, final String locations) {
    ScriptSettings.flyway()
        .dataSource(source)
        .schemas(SCHEMA)
        .locations(locations.split(","))
        .target(version)
        .load()
        .migrate();
  }

  private List<String> tables() {
    return db.fetch(
            "SELECT tablename FROM pg_tables WHERE schemaname = ? ORDER BY tablename", SCHEMA)
        .getValues(0, String.class);
  }
}
