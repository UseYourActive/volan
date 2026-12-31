package com.volan.garage.bm.alert.control;

import io.smallrye.config.ConfigMapping;
import java.util.Optional;

/** All four or none; {@link FirebaseSettingsBA} checks it. */
@ConfigMapping(prefix = "alerts.firebase")
public interface FirebaseConfig {

  Optional<String> projectId();

  Optional<String> applicationId();

  Optional<String> apiKey();

  Optional<String> senderId();
}
