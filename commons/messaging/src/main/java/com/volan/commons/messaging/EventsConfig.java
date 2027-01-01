package com.volan.commons.messaging;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;
import java.net.URI;
import java.time.Duration;
import java.util.Optional;
import java.util.Set;

@ConfigMapping(prefix = "volan.events")
public interface EventsConfig {

  /** How the events of this service reach the others. */
  enum Way {
    /** The others read the table, in the order of the numbers. Needs nothing of AWS. */
    FEED,
    /** Each event goes to a topic of AWS first. */
    AWS
  }

  @WithDefault("feed")
  Way way();

  /** The FIFO topic of this service. Only for {@link Way#AWS}, which does not start without it. */
  Optional<String> topicArn();

  /** Only for {@link Way#AWS}, which does not start without it. */
  Optional<String> region();

  /** Only for a local stand-in of AWS. */
  Optional<URI> endpoint();

  /** Off in tests that call a subscriber themselves. */
  @WithDefault("true")
  boolean listen();

  /** How long an event stays in the table after it was sent, unless its type is kept. */
  @WithDefault("30D")
  Duration keepSent();

  /** Events of these types are never deleted by age. Who writes them also says when they go. */
  Optional<Set<String>> keptTypes();
}
