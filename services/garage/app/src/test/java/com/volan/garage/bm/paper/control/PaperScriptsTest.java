package com.volan.garage.bm.paper.control;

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
class PaperScriptsTest {

  private static final String SCHEMA = "with_papers";

  @Inject DataSource source;
  @Inject DSLContext db;

  @BeforeEach
  @AfterEach
  void removeTheSchema() {
    db.execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
  }

  @Test
  void theDetailsOfEachKindCanBeAddedWhenThereArePapers() {
    migrateTo("011.00");
    db.execute(
        "INSERT INTO with_papers.t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " VALUES (gen_random_uuid(), 'anna', 'click-0001', 'Made-up car', now())");
    db.execute(
        "INSERT INTO with_papers.t_paper"
            + " (paper_id, car_id, idempotency_key, kind, valid_from, valid_until, note)"
            + " SELECT gen_random_uuid(), car_id, kind, kind, DATE '2026-04-01',"
            + " DATE '2027-03-31', 'Stays' FROM with_papers.t_car,"
            + " unnest(ARRAY['INSURANCE', 'INSPECTION', 'VIGNETTE', 'TAX']) kind");
    final List<Map<String, Object>> before = papers();

    migrateTo("latest");

    final List<Map<String, Object>> after = papers();
    assertThat(after).hasSize(4);
    for (int i = 0; i < after.size(); i++) {
      assertThat(after.get(i)).containsAllEntriesOf(before.get(i));
      final Map<String, Object> added = after.get(i);
      added.keySet().removeAll(before.get(i).keySet());
      assertThat(added).containsKeys("insurer", "inspection_result", "vignette_sort", "tax_year");
      assertThat(added.values()).containsOnlyNulls();
    }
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

  private List<Map<String, Object>> papers() {
    return db.fetch("SELECT * FROM with_papers.t_paper ORDER BY position").intoMaps();
  }
}
