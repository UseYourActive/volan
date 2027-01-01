package com.volan.commons.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.web.RequestId;
import io.quarkus.runtime.ShutdownEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import org.jboss.logging.Logger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.Message;

/**
 * Reads queues, one thread for each.
 *
 * <p>A message is deleted only after its work is done. When the work fails, the queue shows the
 * message again later, holds back the ones behind it with the same key, and moves it to the dead
 * letter queue after the last try.
 */
@ApplicationScoped
public class QueueListeners {

  static final Duration WAIT = Duration.ofSeconds(10);

  private static final Logger LOG = Logger.getLogger(QueueListeners.class);
  private static final Duration PAUSE_AFTER_A_FAULT = Duration.ofSeconds(5);

  private final SqsClient sqs;
  private final ObjectMapper json;
  private final EventsConfig config;
  private final DeadLetters deadLetters;
  private final CountDownLatch stopping = new CountDownLatch(1);
  private final List<Thread> threads = new CopyOnWriteArrayList<>();

  public QueueListeners(
      final SqsClient sqs,
      final ObjectMapper json,
      final EventsConfig config,
      final DeadLetters deadLetters) {
    this.sqs = sqs;
    this.json = json;
    this.config = config;
    this.deadLetters = deadLetters;
  }

  /**
   * Call it when the service starts.
   *
   * @throws IllegalStateException the events do not go through AWS, so nothing would ever arrive
   */
  public void listen(
      final String name, final String queueUrl, final Consumer<EventEnvelope> handler) {
    if (!config.listen()) {
      LOG.infof("The queue %s is not read, listening is switched off", name);
      return;
    }
    if (config.way() != EventsConfig.Way.AWS) {
      throw new IllegalStateException(
          "The queue " + name + " can be read only with volan.events.way=aws (EVENTS_WAY)");
    }
    deadLetters.watch(name, queueUrl);
    threads.add(
        Thread.ofPlatform().name("queue-" + name).start(() -> read(name, queueUrl, handler)));
  }

  /** Lets the message in work finish. The rest stays in the queue for the next copy. */
  void stop(@Observes final ShutdownEvent event) throws InterruptedException {
    stopping.countDown();
    for (final Thread thread : threads) {
      thread.join(WAIT.plus(PAUSE_AFTER_A_FAULT));
    }
  }

  private void read(
      final String name, final String queueUrl, final Consumer<EventEnvelope> handler) {
    while (stopping.getCount() > 0) {
      try {
        // One at a time: every message that is read costs it a try, also when it only waits
        // behind a failed one.
        sqs.receiveMessage(
                request ->
                    request
                        .queueUrl(queueUrl)
                        .maxNumberOfMessages(1)
                        .waitTimeSeconds((int) WAIT.toSeconds()))
            .messages()
            .forEach(message -> handle(name, queueUrl, message, handler));
      } catch (final SdkException e) {
        LOG.warnf(e, "The queue %s cannot be read, trying again soon", name);
        pause();
      }
    }
  }

  private void handle(
      final String name,
      final String queueUrl,
      final Message message,
      final Consumer<EventEnvelope> handler) {
    try {
      final EventEnvelope event = json.readValue(message.body(), EventEnvelope.class);
      RequestId.start(event.requestId());
      handler.accept(event);
    } catch (final JsonProcessingException | RuntimeException e) {
      LOG.errorf(e, "Message %s of the queue %s failed", message.messageId(), name);
      return;
    } finally {
      RequestId.end();
    }
    sqs.deleteMessage(request -> request.queueUrl(queueUrl).receiptHandle(message.receiptHandle()));
  }

  private void pause() {
    try {
      stopping.await(PAUSE_AFTER_A_FAULT.toMillis(), TimeUnit.MILLISECONDS);
    } catch (final InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }
}
