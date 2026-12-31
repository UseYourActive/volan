package com.volan.garage.bm.alert.control;

import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import io.quarkus.runtime.Startup;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;

/**
 * Whether Google is set up. Made at the start: with only some of the values the service does not
 * start, because no app could use them and nobody would notice.
 */
@Startup
@ApplicationScoped
public class FirebaseSettingsBA {

  private final FirebaseSettingsDO settings;

  public FirebaseSettingsBA(final FirebaseConfig config) {
    final long given =
        List.of(config.projectId(), config.applicationId(), config.apiKey(), config.senderId())
            .stream()
            .filter(Optional::isPresent)
            .count();
    if (given == 0) {
      settings = null;
      return;
    }
    settings =
        new FirebaseSettingsDO(
            needed("project-id", config.projectId()),
            needed("application-id", config.applicationId()),
            needed("api-key", config.apiKey()),
            needed("sender-id", config.senderId()));
  }

  /** Empty when Google is not set up. */
  public Optional<FirebaseSettingsDO> settings() {
    return Optional.ofNullable(settings);
  }

  private static String needed(final String name, final Optional<String> value) {
    return value.orElseThrow(
        () ->
            new IllegalStateException(
                "alerts.firebase." + name + " is missing: set all four values or none"));
  }
}
