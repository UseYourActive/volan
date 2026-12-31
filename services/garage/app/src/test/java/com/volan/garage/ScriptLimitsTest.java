package com.volan.garage;

import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.awaitility.Awaitility.await;

import com.volan.commons.test.TestIdentity;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;
import java.util.concurrent.Executors;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.flywaydb.core.Flyway;
import org.jooq.DSLContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * A script that has to wait for a table gives up, so that it does not hold up everybody else. With
 * the settings of the image that runs the scripts, and in a schema of its own.
 */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ScriptLimitsTest {

  private static final String SCHEMA = "with_limits";
  private static final String TABLE = SCHEMA + ".t_used";
  private static final Path DB_MIGRATION = Path.of("../db-migration");

  @Inject DSLContext db;

  @ConfigProperty(name = "quarkus.datasource.jdbc.url")
  String url;

  @ConfigProperty(name = "quarkus.datasource.username")
  String user;

  @ConfigProperty(name = "quarkus.datasource.password")
  String password;

  @TempDir Path scripts;

  @BeforeEach
  @AfterEach
  void removeTheSchema() {
    db.execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
  }

  @Test
  void aScriptThatWaitsForATableGivesUpAndLaterQuestionsAreAnswered() throws Exception {
    script("V001.00__used.sql", "CREATE TABLE t_used (id INT)");
    migrate();
    script("V002.00__change.sql", "ALTER TABLE t_used ADD COLUMN note TEXT");

    // The holder is closed first: otherwise a script without a limit would never end, nor this
    // test.
    try (var threads = Executors.newVirtualThreadPerTaskExecutor();
        Connection holder = DriverManager.getConnection(url, user, password)) {
      holder.setAutoCommit(false);
      holder.createStatement().execute("SELECT * FROM " + TABLE);

      final var migration = threads.submit(() -> catchThrowable(this::migrate));
      await().atMost(4, SECONDS).until(() -> isWaitedFor("AccessExclusiveLock"));
      final var question = threads.submit(() -> db.fetchCount(db.selectFrom(TABLE)));
      await().atMost(4, SECONDS).until(() -> isWaitedFor("AccessShareLock"));

      // The holder still has the table: only the end of the script lets the question through.
      assertThat(question.get(20, SECONDS)).isZero();
      assertThat(migration.get(20, SECONDS))
          .hasMessageContaining("V002.00__change.sql")
          .hasMessageContaining("canceling statement due to lock timeout");
      holder.rollback();
    }

    migrate();
    assertThat(db.fetch("SELECT note FROM " + TABLE)).isEmpty();
  }

  @Test
  void onlyTheConnectionOfTheScriptsHasTheLimits() throws Exception {
    script(
        "V001.00__limits.sql",
        "CREATE TABLE t_limits AS SELECT current_setting('lock_timeout') AS waiting,"
            + " current_setting('statement_timeout') AS running");

    migrate();

    final var ofScripts = db.fetchSingle("SELECT waiting, running FROM " + SCHEMA + ".t_limits");
    assertThat(ofScripts.intoArray()).containsExactly("5s", "5min");
    assertThat(db.fetchValue("SHOW lock_timeout")).isEqualTo("0");
    assertThat(db.fetchValue("SHOW statement_timeout")).isEqualTo("0");
  }

  /** It waits for all open transactions, so also for one that Flyway itself would hold. */
  @Test
  void anIndexCanBeAddedWhileTheTableIsUsed() throws Exception {
    script("V001.00__used.sql", "CREATE TABLE t_used (id INT)");
    script("V002.00__index.sql", "CREATE INDEX CONCURRENTLY idx_t_used ON t_used (id)");

    migrate();

    assertThat(
            db.fetchValue(
                "SELECT indisvalid FROM pg_index WHERE indexrelid = ?::regclass",
                SCHEMA + ".idx_t_used"))
        .isEqualTo(true);
  }

  private void script(final String name, final String sql) throws IOException {
    Files.writeString(scripts.resolve(name), sql + ";\n");
  }

  /**
   * On a connection of its own as in an environment, never on one of the service. Without the
   * settings a script could wait forever, so the test stops listening after 30 seconds.
   */
  private void migrate() throws IOException {
    final var settings = new Properties();
    try (var file = Files.newBufferedReader(DB_MIGRATION.resolve("flyway.conf"))) {
      settings.load(file);
    }
    settings.replaceAll(
        (name, value) -> value.toString().replace("/flyway/sql", DB_MIGRATION.toString()));
    Flyway.configure()
        .configuration(settings)
        .dataSource(url + "&socketTimeout=30", user, password)
        .schemas(SCHEMA)
        .locations("filesystem:" + scripts)
        .load()
        .migrate();
  }

  private boolean isWaitedFor(final String mode) {
    return db.fetch(
            "SELECT 1 FROM pg_locks WHERE relation = ?::regclass AND mode = ? AND NOT granted",
            TABLE,
            mode)
        .isNotEmpty();
  }
}
