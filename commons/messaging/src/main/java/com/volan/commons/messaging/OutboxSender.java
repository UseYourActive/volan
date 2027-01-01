package com.volan.commons.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.error.SystemUnavailableException;
import io.opentelemetry.api.metrics.DoubleGauge;
import io.opentelemetry.api.metrics.Meter;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import org.jboss.logging.Logger;
import org.jooq.DSLContext;
import org.jooq.Record;
import org.jooq.impl.DSL;

/**
 * Gives each event in the outbox its number, in the order they were written. With {@link
 * EventsConfig.Way#AWS} the event goes to the topic first, and gets no number until it was
 * accepted. An event without a number waits.
 *
 * <p>The number is given after the transaction of the change has ended, so none appears later below
 * one that somebody has already read. The position cannot promise that: it is given before.
 *
 * <p>One sender at a time, over all copies of the service: two would let "shipped" overtake
 * "placed", or give a number twice. The lock lives as long as the transaction, and that is why this
 * one place calls another system inside a transaction. It costs one connection, and the client
 * gives up after seconds.
 *
 * <p>An event can go out twice when the service stops between sending and marking. Receivers know
 * that, see {@link Inbox}.
 */
@ApplicationScoped
public class OutboxSender {

  /** Any number that no other lock of this database uses. */
  static final long LOCK = 7001;

  private static final Logger LOG = Logger.getLogger(OutboxSender.class);
  private static final int BATCH = 50;

  private final DSLContext db;
  private final Outbox outbox;
  private final EventPublisher publisher;
  private final ObjectMapper json;
  private final EventsConfig config;
  private final DoubleGauge waitingAge;

  public OutboxSender(
      final DSLContext db,
      final Outbox outbox,
      final EventPublisher publisher,
      final ObjectMapper json,
      final EventsConfig config,
      final Instance<Meter> meter) {
    this.db = db;
    this.outbox = outbox;
    this.publisher = publisher;
    this.json = json;
    this.config = config;
    // A service without OpenTelemetry has no meter, and sends its events all the same.
    this.waitingAge =
        meter.isResolvable()
            ? meter.get().gaugeBuilder("events.waiting.age").setUnit("s").build()
            : null;
  }

  @Scheduled(
      every = "${volan.events.send-every:1s}",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  public void sendWaiting() {
    boolean more = true;
    while (more) {
      more = QuarkusTransaction.requiringNew().call(this::sendBatch);
    }
  }

  /** An alarm watches this number: it grows when events cannot leave, whatever the reason is. */
  @Scheduled(every = "30s")
  public void measureWaiting() {
    if (waitingAge != null) {
      waitingAge.set(oldestWaiting().toMillis() / 1000.0);
    }
  }

  Duration oldestWaiting() {
    final OffsetDateTime oldest =
        db.select(DSL.min(Outbox.OCCURRED_AT))
            .from(Outbox.TABLE)
            .where(Outbox.FEED_NUMBER.isNull())
            .fetchSingle()
            .value1();
    return oldest == null ? Duration.ZERO : Duration.between(oldest, outbox.now());
  }

  /** What waits stays, however old it is, and so do the types that the service keeps. */
  @Scheduled(every = "1h", delayed = "1m")
  public void removeOldSent() {
    QuarkusTransaction.requiringNew()
        .run(
            () ->
                db.deleteFrom(Outbox.TABLE)
                    .where(Outbox.SENT_AT.lt(outbox.now().minus(config.keepSent())))
                    .and(Outbox.FEED_NUMBER.isNotNull())
                    .and(Outbox.TYPE.notIn(config.keptTypes().orElse(Set.of())))
                    .execute());
  }

  /** Returns true when there may be more to send. */
  private boolean sendBatch() {
    if (!db.select(DSL.field("pg_try_advisory_xact_lock({0})", Boolean.class, DSL.val(LOCK)))
        .fetchSingle()
        .value1()) {
      return false;
    }
    final List<Record> waiting =
        db.select()
            .from(Outbox.TABLE)
            .where(Outbox.FEED_NUMBER.isNull())
            .orderBy(Outbox.POSITION)
            .limit(BATCH)
            .fetch();
    if (waiting.isEmpty()) {
      return false;
    }
    long number = largestNumber();
    for (final Record row : waiting) {
      try {
        publish(row);
      } catch (final SystemUnavailableException e) {
        LOG.warnf(e, "Events wait, the next try comes with the next turn");
        return false;
      }
      number++;
      db.update(Outbox.TABLE)
          .set(Outbox.FEED_NUMBER, number)
          .set(Outbox.SENT_AT, DSL.coalesce(Outbox.SENT_AT, outbox.now()))
          .where(Outbox.POSITION.eq(row.get(Outbox.POSITION)))
          .execute();
    }
    return waiting.size() == BATCH;
  }

  /** A version before the numbers may have sent the event already. */
  private void publish(final Record row) {
    if (config.way() == EventsConfig.Way.AWS && row.get(Outbox.SENT_AT) == null) {
      publisher.publish(toEvent(row));
    }
  }

  /**
   * Not a sequence: the user of a service has no right on one. Only the holder of the lock writes
   * numbers, so nobody else takes the next one.
   */
  private long largestNumber() {
    return db.select(DSL.coalesce(DSL.max(Outbox.FEED_NUMBER), 0L))
        .from(Outbox.TABLE)
        .fetchSingle()
        .value1();
  }

  private EventEnvelope toEvent(final Record row) {
    try {
      return new EventEnvelope(
          row.get(Outbox.ID),
          row.get(Outbox.TYPE),
          row.get(Outbox.KEY),
          row.get(Outbox.OCCURRED_AT).toInstant(),
          row.get(Outbox.REQUEST_ID),
          json.readTree(row.get(Outbox.PAYLOAD)));
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException("Unreadable event " + row.get(Outbox.ID), e);
    }
  }
}
