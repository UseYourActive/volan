package com.volan.commons.messaging;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.util.ArrayList;
import java.util.List;

/** Refuses the start when a setting is missing, so that nobody learns it from the first event. */
@ApplicationScoped
class EventsStart {

  void check(@Observes final StartupEvent event, final EventsConfig config) {
    check(config);
  }

  static void check(final EventsConfig config) {
    if (config.way() != EventsConfig.Way.AWS) {
      return;
    }
    final List<String> missing = new ArrayList<>();
    if (config.topicArn().isEmpty()) {
      missing.add("volan.events.topic-arn (EVENTS_TOPIC_ARN)");
    }
    if (config.region().isEmpty()) {
      missing.add("volan.events.region (AWS_REGION)");
    }
    if (!missing.isEmpty()) {
      throw new IllegalStateException(
          "Events go through AWS (EVENTS_WAY=aws), but this is not set: "
              + String.join(", ", missing));
    }
  }
}
