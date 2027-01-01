package com.volan.commons.messaging;

import java.net.URI;
import java.time.Duration;
import java.util.Optional;
import java.util.Set;

/** The settings of a service as a test needs them, without a file. */
record TestEventsConfig(
    Way way,
    Optional<String> topicArn,
    Optional<String> region,
    Optional<URI> endpoint,
    boolean listen,
    Duration keepSent,
    Optional<Set<String>> keptTypes)
    implements EventsConfig {

  static TestEventsConfig with(final Way way, final String topicArn, final String region) {
    return new TestEventsConfig(
        way,
        Optional.ofNullable(topicArn),
        Optional.ofNullable(region),
        Optional.empty(),
        true,
        Duration.ofDays(30),
        Optional.empty());
  }

  TestEventsConfig keeping(final String... types) {
    return new TestEventsConfig(
        way, topicArn, region, endpoint, listen, keepSent, Optional.of(Set.of(types)));
  }
}
