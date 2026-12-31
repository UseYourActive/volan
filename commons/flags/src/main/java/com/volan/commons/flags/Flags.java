package com.volan.commons.flags;

import dev.openfeature.sdk.Client;
import dev.openfeature.sdk.FlagEvaluationDetails;
import dev.openfeature.sdk.OpenFeatureAPI;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.jboss.logging.Logger;

/** Asks whether a feature is on. The flags themselves live in the repository feature-flags. */
@ApplicationScoped
public class Flags {

  private static final Logger LOG = Logger.getLogger(Flags.class);

  private final Client client;
  private final Set<String> reported = ConcurrentHashMap.newKeySet();

  public Flags(final FlagsConfig config) {
    OpenFeatureAPI.getInstance().setProviderAndWait(new FlagFile(config));
    this.client = OpenFeatureAPI.getInstance().getClient();
  }

  /**
   * @param otherwise the answer when the file is missing or does not know the flag. Choose what is
   *     safe when something is broken: usually what the service did before the flag existed.
   */
  public boolean isOn(final String flag, final boolean otherwise) {
    final FlagEvaluationDetails<Boolean> answer = client.getBooleanDetails(flag, otherwise);
    // A misspelled name would otherwise be answered with the safe value for years, and nobody knew.
    if (answer.getErrorCode() != null && reported.add(flag)) {
      LOG.warnf(
          "Flag %s cannot be read (%s), so it counts as %s",
          flag, answer.getErrorCode(), otherwise);
    }
    return answer.getValue();
  }
}
