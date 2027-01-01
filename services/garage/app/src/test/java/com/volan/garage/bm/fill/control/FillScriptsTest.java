package com.volan.garage.bm.fill.control;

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

/** The scripts, in a schema of its own, so the tables of the other tests stay as they are. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class FillScriptsTest {

  private static final String SCHEMA = "with_fills";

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

    assertThat(fills()).isEmpty();
    assertThat(db.fetch("SELECT * FROM with_fills.t_import")).isEmpty();
    assertThat(
            db.fetchValue(
                "SELECT convalidated FROM pg_constraint WHERE conname = 'fk_t_fill_import'"
                    + " AND conrelid = 'with_fills.t_fill'::regclass"))
        .isEqualTo(true);
    assertThat(
            db.fetchValue(
                "SELECT indisvalid FROM pg_index"
                    + " WHERE indexrelid = 'with_fills.idx_t_fill_import'::regclass"))
        .isEqualTo(true);
  }

  @Test
  void importsCanBeAddedWhenThereAreFillsAndChangeNone() {
    migrateTo("014.00");
    addACarWithFills(3);
    final List<Map<String, Object>> before = fills();

    migrateTo("latest");

    final List<Map<String, Object>> after = fills();
    assertThat(after).hasSize(3).allSatisfy(fill -> assertThat(fill).containsKey("import_id"));
    after.forEach(fill -> assertThat(fill.remove("import_id")).isNull());
    assertThat(after).isEqualTo(before);
  }

  @Test
  void anImportThatIsDeletedTakesOnlyItsFillsAlong() {
    migrateTo("latest");
    addACarWithFills(3);
    db.execute(
        "INSERT INTO with_fills.t_import"
            + " (import_id, car_id, idempotency_key, kind, content_hash, imported_at)"
            + " SELECT gen_random_uuid(), car_id, 'click-0001', 'FILLS', 'hash', now()"
            + " FROM with_fills.t_car");
    db.execute(
        "UPDATE with_fills.t_fill SET import_id = (SELECT import_id FROM with_fills.t_import)"
            + " WHERE idempotency_key <> 'typed-1'");

    db.execute("DELETE FROM with_fills.t_import");

    assertThat(fills()).extracting(fill -> fill.get("idempotency_key")).containsExactly("typed-1");
  }

  private void addACarWithFills(final int howMany) {
    db.execute(
        "INSERT INTO with_fills.t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " VALUES (gen_random_uuid(), 'anna', 'click-0001', 'Made-up car', now())");
    db.execute(
        "INSERT INTO with_fills.t_fill (fill_id, car_id, idempotency_key, filled_on, odometer_km,"
            + " fuel, amount_milli, total_cents, is_full, missed_before)"
            + " SELECT gen_random_uuid(), car_id, 'typed-' || i, DATE '2026-05-01' + i, 10000 + i,"
            + " 'LPG', 30000, 4200, true, false"
            + " FROM with_fills.t_car, generate_series(1, ?) i",
        howMany);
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

  private List<Map<String, Object>> fills() {
    return db.fetch("SELECT * FROM with_fills.t_fill ORDER BY position").intoMaps();
  }
}
