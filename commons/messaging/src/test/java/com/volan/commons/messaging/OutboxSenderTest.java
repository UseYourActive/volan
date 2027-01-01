package com.volan.commons.messaging;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.error.SystemUnavailableException;
import com.volan.commons.messaging.EventsConfig.Way;
import com.volan.commons.web.RequestId;
import io.opentelemetry.api.metrics.Meter;
import io.quarkus.narayana.jta.QuarkusTransaction;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

/**
 * With a real PostgreSQL, a clock that stands still, and a topic that can be away. The service
 * itself has no setting of AWS here, so these tests also show that it starts without one.
 */
@QuarkusTest
class OutboxSenderTest {

  private static final Instant NOW = Instant.parse("2030-05-17T10:15:30Z");

  @Inject DSLContext db;
  @Inject ObjectMapper json;
  @Inject EventsConfig config;
  @Inject OutboxSender ofTheService;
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
    assertThat(numbered()).containsExactly("first");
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

  @ParameterizedTest
  @EnumSource
  void moreThanOneBatchGetsItsNumbersInOneTurnInTheOrderOfThePosition(final Way way) {
    final String[] keys =
        IntStream.rangeClosed(1, 51).mapToObj(i -> "k" + i).toArray(String[]::new);
    append(NOW, keys);

    senderAt(NOW, way).sendWaiting();

    assertThat(numbered()).containsExactly(keys);
    assertThat(numbers()).doesNotHaveDuplicates().hasSize(51);
    assertThat(waiting()).isEmpty();
  }

  @Test
  void withoutASettingTheEventsNeedNoTopic() {
    append(NOW, "car-1");

    ofTheService.sendWaiting();

    assertThat(config.way()).isEqualTo(Way.FEED);
    assertThat(config.topicArn()).isEmpty();
    assertThat(config.region()).isEmpty();
    assertThat(numbered()).containsExactly("car-1");
  }

  @Test
  void theFeedCallsNoTopic() {
    append(NOW, "car-1");

    senderAt(NOW, Way.FEED).sendWaiting();

    assertThat(topic.keys()).isEmpty();
    assertThat(numbered()).containsExactly("car-1");
    assertThat(sentAt("car-1")).isEqualTo(NOW);
  }

  @ParameterizedTest
  @EnumSource
  void aChangeThatBeganFirstAndEndsLastGetsTheHigherNumber(final Way way) {
    final OutboxSender sender = senderAt(NOW, way);

    // GIVEN the slow change has written its event, and not ended
    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              outboxAt(NOW).append("CarAdded", "slow", Map.of());
              append(NOW, "fast");
              // WHEN the sender runs in between
              QuarkusTransaction.suspendingExisting().run(sender::sendWaiting);
              assertThat(QuarkusTransaction.suspendingExisting().call(this::numbered))
                  .containsExactly("fast");
            });
    sender.sendWaiting();

    // THEN
    assertThat(keysInTheTable()).as("by position").containsExactly("slow", "fast");
    assertThat(numbered()).as("by number").containsExactly("fast", "slow");
  }

  @ParameterizedTest
  @EnumSource
  void whileSomebodyElseHoldsTheLockNoEventGetsANumber(final Way way) {
    append(NOW, "car-1");

    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              db.execute("SELECT pg_advisory_xact_lock(" + OutboxSender.LOCK + ")");
              QuarkusTransaction.suspendingExisting().run(senderAt(NOW, way)::sendWaiting);
            });

    assertThat(numbered()).isEmpty();
    assertThat(topic.keys()).isEmpty();

    senderAt(NOW, way).sendWaiting();

    assertThat(numbered()).containsExactly("car-1");
  }

  @ParameterizedTest
  @EnumSource
  void whatAnOlderVersionSentGetsANumberAndIsNotSentAgain(final Way way) {
    // GIVEN
    final Instant before = NOW.minus(Duration.ofDays(3));
    append(before, "sent before");
    db.update(Outbox.TABLE).set(Outbox.SENT_AT, before.atOffset(ZoneOffset.UTC)).execute();
    append(NOW, "new");

    // WHEN
    senderAt(NOW, way).sendWaiting();

    // THEN
    assertThat(numbered()).containsExactly("sent before", "new");
    assertThat(topic.keys()).doesNotContain("sent before");
    assertThat(sentAt("sent before")).isEqualTo(before);
    assertThat(sentAt("new")).isEqualTo(NOW);
  }

  @Test
  void theNumbersGoOnAfterTheLargestOne() {
    append(NOW, "first", "second");
    senderAt(NOW, Way.FEED).sendWaiting();
    append(NOW, "third");

    senderAt(NOW, Way.FEED).sendWaiting();

    assertThat(numbers()).containsExactly(1L, 2L, 3L);
  }

  @Test
  void theAgeIsThatOfTheOldestEventWithoutANumber() {
    final OutboxSender sender = senderAt(NOW, Way.FEED);
    assertThat(sender.oldestWaiting()).isZero();

    // GIVEN one that an older version sent, which has no number either
    append(NOW.minusSeconds(600), "sent before");
    db.update(Outbox.TABLE).set(Outbox.SENT_AT, NOW.atOffset(ZoneOffset.UTC)).execute();
    append(NOW.minusSeconds(60), "new");

    assertThat(sender.oldestWaiting()).isEqualTo(Duration.ofSeconds(600));

    sender.sendWaiting();

    assertThat(sender.oldestWaiting()).isZero();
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
      append(NOW, "car-1");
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
                "CarAdded",
                "car-1",
                NOW,
                "complaint-4711",
                json.valueToTree(Map.of("doors", 5))));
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
  void anEventStays30Days() {
    append(NOW, "car-1");
    senderAt(NOW, Way.FEED).sendWaiting();

    senderAt(NOW.plus(Duration.ofDays(30)), Way.FEED).removeOldSent();
    assertThat(keysInTheTable()).containsExactly("car-1");

    senderAt(NOW.plus(Duration.ofDays(31)), Way.FEED).removeOldSent();
    assertThat(keysInTheTable()).isEmpty();
  }

  @Test
  void aTypeThatIsKeptIsNeverRemovedByAge() {
    append(NOW, "car-1");
    senderAt(NOW, Way.FEED).sendWaiting();

    new OutboxSender(
            db,
            outboxAt(NOW.plus(Duration.ofDays(365))),
            topic,
            json,
            TestEventsConfig.with(Way.FEED, null, null).keeping("CarAdded", "CarChanged"),
            meter)
        .removeOldSent();

    assertThat(keysInTheTable()).containsExactly("car-1");
  }

  @Test
  void anEventThatNeverLeftIsNotRemoved() {
    append(NOW.minus(config.keepSent()).minus(Duration.ofDays(365)), "never sent");

    senderAt(NOW).removeOldSent();

    assertThat(waiting()).containsExactly("never sent");
  }

  @Test
  void anEventWithoutANumberIsNotRemovedAlsoWhenAnOlderVersionSentIt() {
    append(NOW, "sent before");
    db.update(Outbox.TABLE).set(Outbox.SENT_AT, NOW.atOffset(ZoneOffset.UTC)).execute();

    senderAt(NOW.plus(Duration.ofDays(365)), Way.FEED).removeOldSent();

    assertThat(keysInTheTable()).containsExactly("sent before");
  }

  /** With the topic, as all tests that look at what arrived need it. */
  private OutboxSender senderAt(final Instant now) {
    return senderAt(now, Way.AWS);
  }

  private OutboxSender senderAt(final Instant now, final Way way) {
    return new OutboxSender(
        db, outboxAt(now), topic, json, TestEventsConfig.with(way, null, null), meter);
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
                outbox.append("CarAdded", key, Map.of("doors", 5));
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

  /** The keys of the events with a number, in the order of the numbers. */
  private List<String> numbered() {
    return db.select(Outbox.KEY)
        .from(Outbox.TABLE)
        .where(Outbox.FEED_NUMBER.isNotNull())
        .orderBy(Outbox.FEED_NUMBER)
        .fetch(Outbox.KEY);
  }

  private List<Long> numbers() {
    return db.select(Outbox.FEED_NUMBER)
        .from(Outbox.TABLE)
        .orderBy(Outbox.FEED_NUMBER)
        .fetch(Outbox.FEED_NUMBER);
  }

  private Instant sentAt(final String key) {
    return db.select(Outbox.SENT_AT)
        .from(Outbox.TABLE)
        .where(Outbox.KEY.eq(key))
        .fetchSingle()
        .value1()
        .toInstant();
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
