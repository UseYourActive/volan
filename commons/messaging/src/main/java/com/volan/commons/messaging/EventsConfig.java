package com.volan.commons.messaging;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;
import java.net.URI;
import java.time.Duration;
import java.util.Optional;

@ConfigMapping(prefix = "volan.events")
public interface EventsConfig {

  /** The FIFO topic of this service. */
  String topicArn();

  String region();

  /** Only for a local stand-in of AWS. */
  Optional<URI> endpoint();

  /** Off in tests that call a subscriber themselves. */
  @WithDefault("true")
  boolean listen();

  /** How long a sent event stays in the table, to look at it after a fault. */
  @WithDefault("7D")
  Duration keepSent();
}
