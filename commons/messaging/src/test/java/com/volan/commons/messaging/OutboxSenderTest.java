package com.volan.commons.messaging;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.error.SystemUnavailableException;
import com.volan.commons.web.RequestId;
import io.opentelemetry.api.metrics.Meter;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import org.jooq.DSLContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** With a real PostgreSQL, a clock that stands still, and a topic that can be away. */
@QuarkusTest
@WithTestResource(LocalAws.class)
class OutboxSenderTest {

  private static final Instant NOW = Instant.parse("2030-05-17T10:15:30Z");

  @Inject DSLContext db;
  @Inject ObjectMapper json;
  @Inject EventsConfig config;
  @Inject Instance<Meter> meter;

  private final Topic topic = new Topic();

  @BeforeEach
  void startFresh() {
    db.execute("TRUNCATE t_outbox");
  }

  @Test
  void eventsWaitInOrderWhileTheTopicIsAway() {
    // GIVEN
    append(NOW, "first", "second", "third");
    topic.awayFor = "second";

    // WHEN
    senderAt(NOW).sendWaiting();

    // THEN nothing overtakes the event that could not leave
    assertThat(topic.keys()).containsExactly("first");
    assertThat(waiting()).containsExactly("second", "third");
  }

  @Test
  void whatWaitedLeavesOnceWhenTheTopicIsBack() {
    // GIVEN
    append(NOW, "first", "second", "third");
    topic.awayFor = "second";
    senderAt(NOW).sendWaiting();
    topic.awayFor = null;

    // WHEN
    senderAt(NOW).sendWaiting();

    // THEN
    assertThat(topic.keys()).containsExactly("first", "second", "third");
    assertThat(waiting()).isEmpty();
  }

  @Test
  void moreThanOneBatchLeavesInOneTurn() {
    final String[] keys =
        IntStream.rangeClosed(1, 51).mapToObj(i -> "k" + i).toArray(String[]::new);
    append(NOW, keys);

    senderAt(NOW).sendWaiting();

    assertThat(topic.keys()).containsExactly(keys);
    assertThat(waiting()).isEmpty();
  }

  @Test
  void anEventLeavesAsItWasWritten() {
    // GIVEN
    RequestId.start("complaint-4711");
    try {
      append(NOW, "order-1");
    } finally {
      RequestId.end();
    }

    // WHEN it leaves later than it happened
    senderAt(NOW.plusSeconds(60)).sendWaiting();

    // THEN
    assertThat(topic.events)
        .containsExactly(
            new EventEnvelope(
                db.select(Outbox.ID).from(Outbox.TABLE).fetchSingle().value1(),
                "OrderPlaced",
                "order-1",
                NOW,
                "complaint-4711",
                json.valueToTree(Map.of("total", 5))));
  }

  @Test
  void aSentEventIsRemovedOnlyAfterItsTime() {
    // GIVEN one event that is a moment too old, and one exactly at the limit
    final Instant limit = NOW.minus(config.keepSent());
    append(limit, "too old");
    senderAt(limit.minusMillis(1)).sendWaiting();
    append(limit, "at the limit");
    senderAt(limit).sendWaiting();

    // WHEN
    senderAt(NOW).removeOldSent();

    // THEN
    assertThat(keysInTheTable()).containsExactly("at the limit");
  }

  @Test
  void anEventThatNeverLeftIsNotRemoved() {
    append(NOW.minus(config.keepSent()).minus(Duration.ofDays(365)), "never sent");

    senderAt(NOW).removeOldSent();

    assertThat(waiting()).containsExactly("never sent");
  }

  private OutboxSender senderAt(final Instant now) {
    return new OutboxSender(db, outboxAt(now), topic, json, config, meter);
  }

  private Outbox outboxAt(final Instant now) {
    return new Outbox(db, json, Clock.fixed(now, ZoneOffset.UTC));
  }

  private void append(final Instant occurredAt, final String... keys) {
    final Outbox outbox = outboxAt(occurredAt);
    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              for (final String key : keys) {
                outbox.append("OrderPlaced", key, Map.of("total", 5));
              }
            });
  }

  private List<String> waiting() {
    return db.select(Outbox.KEY)
        .from(Outbox.TABLE)
        .where(Outbox.SENT_AT.isNull())
        .orderBy(Outbox.POSITION)
        .fetch(Outbox.KEY);
  }

  private List<String> keysInTheTable() {
    return db.select(Outbox.KEY).from(Outbox.TABLE).orderBy(Outbox.POSITION).fetch(Outbox.KEY);
  }

  /** Remembers what arrived, and gives no answer for the key it is away for. */
  private static final class Topic implements EventPublisher {

    private final List<EventEnvelope> events = new ArrayList<>();
    private String awayFor;

    @Override
    public void publish(final EventEnvelope event) {
      if (event.key().equals(awayFor)) {
        throw new SystemUnavailableException(
            "event-topic", new IllegalStateException("on purpose"));
      }
      events.add(event);
    }

    private List<String> keys() {
      return events.stream().map(EventEnvelope::key).toList();
    }
  }
}
