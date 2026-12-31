package com.volan.commons.messaging;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.volan.commons.web.RequestId;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jooq.DSLContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.QueueAttributeName;

/** With a real PostgreSQL, a real topic and a real queue. */
@QuarkusTest
@WithTestResource(LocalAws.class)
class MessagingTest {

  @Inject Outbox outbox;
  @Inject OutboxSender sender;
  @Inject Inbox inbox;
  @Inject QueueListeners listeners;
  @Inject DSLContext db;
  @Inject DeadLetters deadLetters;
  @Inject SqsClient sqs;

  @ConfigProperty(name = "test.queue-url")
  String queueUrl;

  @BeforeEach
  void startFresh() {
    db.execute("TRUNCATE t_outbox, t_inbox");
  }

  @Test
  void eventsArriveOnceInOrderAndAlsoAfterAFailure() {
    // GIVEN
    RequestId.start("complaint-4711");
    append("OrderPlaced");
    append("OrderShipped");
    RequestId.end();
    final List<EventEnvelope> handled = new CopyOnWriteArrayList<>();
    final AtomicInteger tries = new AtomicInteger();

    // WHEN the first try of the first event fails
    sender.sendWaiting();
    sender.sendWaiting();
    listeners.listen(
        "events",
        queueUrl,
        event -> {
          if (tries.incrementAndGet() == 1) {
            throw new IllegalStateException("on purpose");
          }
          handled.add(event);
        });

    // THEN the second one has waited for it
    await().atMost(Duration.ofSeconds(30)).until(() -> handled.size() >= 2);
    assertThat(handled)
        .extracting(EventEnvelope::type)
        .containsExactly("OrderPlaced", "OrderShipped");
    assertThat(handled).extracting(EventEnvelope::requestId).containsOnly("complaint-4711");
    assertThat(waiting()).isZero();
  }

  @Test
  void withoutATransactionNothingIsAccepted() {
    assertThatThrownBy(() -> outbox.append("OrderPlaced", "1", Map.of()))
        .hasMessageContaining("ransaction");
  }

  @Test
  void anEventOfAChangeThatFailedIsNotThere() {
    assertThatThrownBy(
            () ->
                QuarkusTransaction.requiringNew()
                    .run(
                        () -> {
                          outbox.append("OrderPlaced", "1", Map.of());
                          throw new IllegalStateException("the change fails");
                        }))
        .isInstanceOf(IllegalStateException.class);

    assertThat(waiting()).isZero();
  }

  @Test
  void aSecondSenderDoesNothingWhileTheFirstOneWorks() {
    append("OrderPlaced");

    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              db.execute("SELECT pg_advisory_xact_lock(" + OutboxSender.LOCK + ")");
              QuarkusTransaction.suspendingExisting().run(sender::sendWaiting);
            });

    assertThat(waiting()).isEqualTo(1);
  }

  @Test
  void theAgeOfTheOldestWaitingEventIsKnown() {
    assertThat(sender.oldestWaiting()).isZero();

    append("OrderPlaced");
    db.execute("UPDATE t_outbox SET occurred_at = occurred_at - interval '10 minutes'");

    assertThat(sender.oldestWaiting()).isBetween(Duration.ofMinutes(10), Duration.ofMinutes(11));
  }

  @Test
  void failedMessagesAreCountedBehindTheirQueue() {
    final String dead = sqs.createQueue(q -> q.queueName("parcels-dlq")).queueUrl();
    final String queue =
        sqs.createQueue(
                q ->
                    q.queueName("parcels")
                        .attributes(
                            Map.of(
                                QueueAttributeName.REDRIVE_POLICY,
                                """
                                {"deadLetterTargetArn":\
                                "arn:aws:sqs:eu-central-1:000000000000:parcels-dlq",\
                                "maxReceiveCount":"3"}""")))
            .queueUrl();
    assertThat(deadLetters.count(queue)).isZero();

    sqs.sendMessage(m -> m.queueUrl(dead).messageBody("{}"));

    assertThat(deadLetters.count(queue)).isEqualTo(1);
    assertThat(deadLetters.count(queueUrl)).as("a queue without one").isZero();
  }

  @Test
  void anEventIsNewOnlyOnce() {
    final UUID id = UUID.randomUUID();

    assertThat(QuarkusTransaction.requiringNew().call(() -> inbox.isNew(id))).isTrue();
    assertThat(QuarkusTransaction.requiringNew().call(() -> inbox.isNew(id))).isFalse();
  }

  private void append(final String type) {
    QuarkusTransaction.requiringNew().run(() -> outbox.append(type, "order-1", Map.of("total", 5)));
  }

  private int waiting() {
    return db.fetchCount(Outbox.TABLE, Outbox.SENT_AT.isNull());
  }
}
