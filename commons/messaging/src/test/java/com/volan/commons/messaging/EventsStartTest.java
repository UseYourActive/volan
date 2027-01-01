package com.volan.commons.messaging;

import static com.volan.commons.messaging.EventsConfig.Way.AWS;
import static com.volan.commons.messaging.EventsConfig.Way.FEED;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import org.junit.jupiter.api.Test;

class EventsStartTest {

  private static final String TOPIC = "arn:aws:sns:eu-central-1:000000000000:events.fifo";
  private static final String REGION = "eu-central-1";

  @Test
  void theFeedNeedsNothingOfAws() {
    assertThatCode(() -> EventsStart.check(TestEventsConfig.with(FEED, null, null)))
        .doesNotThrowAnyException();
  }

  @Test
  void awsStartsWithTopicAndRegion() {
    assertThatCode(() -> EventsStart.check(TestEventsConfig.with(AWS, TOPIC, REGION)))
        .doesNotThrowAnyException();
  }

  @Test
  void awsWithoutATopicIsRefusedByName() {
    assertThatIllegalStateException()
        .isThrownBy(() -> EventsStart.check(TestEventsConfig.with(AWS, null, REGION)))
        .withMessageContaining("EVENTS_TOPIC_ARN")
        .withMessageNotContaining("AWS_REGION");
  }

  @Test
  void awsWithoutARegionIsRefusedByName() {
    assertThatIllegalStateException()
        .isThrownBy(() -> EventsStart.check(TestEventsConfig.with(AWS, TOPIC, null)))
        .withMessageContaining("AWS_REGION")
        .withMessageNotContaining("EVENTS_TOPIC_ARN");
  }

  @Test
  void bothAreNamedWhenBothAreMissing() {
    assertThatIllegalStateException()
        .isThrownBy(() -> EventsStart.check(TestEventsConfig.with(AWS, null, null)))
        .withMessageContaining("EVENTS_TOPIC_ARN")
        .withMessageContaining("AWS_REGION");
  }

  @Test
  void aQueueIsNotReadWhileTheEventsDoNotGoThroughAws() {
    final QueueListeners listeners =
        new QueueListeners(null, null, TestEventsConfig.with(FEED, null, null), null);

    assertThatIllegalStateException()
        .isThrownBy(() -> listeners.listen("papers", "http://localhost/papers", event -> {}))
        .withMessageContaining("papers")
        .withMessageContaining("EVENTS_WAY");
  }
}
