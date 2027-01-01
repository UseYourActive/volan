package com.volan.garage.testing;

import io.quarkus.flyway.FlywayConfigurationCustomizer;
import jakarta.inject.Singleton;
import java.util.Map;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;

/**
 * Flyway for tests, also for the scripts that run when the tests start. Its lock belongs to the
 * connection, as in {@code db-migration/flyway.conf}: with one in a transaction {@code CREATE INDEX
 * CONCURRENTLY} would wait for Flyway itself and never end.
 */
@Singleton
public class ScriptSettings implements FlywayConfigurationCustomizer {

  @Override
  public void customize(final FluentConfiguration configuration) {
    configuration.configuration(Map.of("flyway.postgresql.transactional.lock", "false"));
  }

  /** For a test that runs the scripts in a schema of its own. */
  public static FluentConfiguration flyway() {
    final FluentConfiguration configuration = Flyway.configure();
    new ScriptSettings().customize(configuration);
    return configuration;
  }
}
