package com.volan.garage.bm.alert.control;

import com.volan.garage.bm.alert.entity.FirebaseSettingsDO;
import com.volan.garage.integration.google.boundary.GoogleMessagesESI;
import io.quarkus.runtime.Startup;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;
import org.jboss.logging.Logger;

/**
 * Whether Google is set up. Made at the start: with only some of the values, without the key or
 * with that of another project the service does not start, because no phone would be told anything
 * and nobody would notice.
 */
@Startup
@ApplicationScoped
public class FirebaseSettingsBA {

  private static final Logger LOG = Logger.getLogger(FirebaseSettingsBA.class);

  private final FirebaseSettingsDO settings;

  public FirebaseSettingsBA(final FirebaseConfig config, final GoogleMessagesESI google) {
    final long given =
        List.of(config.projectId(), config.applicationId(), config.apiKey(), config.senderId())
            .stream()
            .filter(Optional::isPresent)
            .count();
    if (given == 0 && google.projectOfTheKey().isEmpty()) {
      LOG.info("Google is not set up, so no phone is told about reminders");
      settings = null;
      return;
    }
    settings =
        new FirebaseSettingsDO(
            needed("project-id", config.projectId()),
            needed("application-id", config.applicationId()),
            needed("api-key", config.apiKey()),
            needed("sender-id", config.senderId()));
    checkKey(google.projectOfTheKey());
  }

  /** Empty when Google is not set up. */
  public Optional<FirebaseSettingsDO> settings() {
    return Optional.ofNullable(settings);
  }

  private void checkKey(final Optional<String> projectOfTheKey) {
    if (projectOfTheKey.isEmpty()) {
      throw new IllegalStateException(
          "The key file of Google is missing: set all four values of alerts.firebase and the file,"
              + " or none");
    }
    if (!projectOfTheKey.get().equals(settings.projectId())) {
      throw new IllegalStateException(
          "The key file of Google belongs to another project than alerts.firebase.project-id");
    }
  }

  private static String needed(final String name, final Optional<String> value) {
    return value.orElseThrow(
        () ->
            new IllegalStateException(
                "alerts.firebase."
                    + name
                    + " is missing: set all four values and the key file, or none"));
  }
}
