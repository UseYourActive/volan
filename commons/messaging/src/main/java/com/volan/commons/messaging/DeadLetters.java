package com.volan.commons.messaging;

import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.metrics.LongGauge;
import io.opentelemetry.api.metrics.Meter;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jboss.logging.Logger;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.QueueAttributeName;

/**
 * Counts the messages that failed too often. Nobody reads a dead letter queue by itself, so an
 * alarm watches this number.
 */
@ApplicationScoped
public class DeadLetters {

  private static final Logger LOG = Logger.getLogger(DeadLetters.class);
  private static final Pattern TARGET =
      Pattern.compile("\"deadLetterTargetArn\"\\s*:\\s*\"[^\"]*:([^:\"]+)\"");

  private final SqsClient sqs;
  private final LongGauge gauge;
  private final Map<String, String> queues = new ConcurrentHashMap<>();

  public DeadLetters(final SqsClient sqs, final Instance<Meter> meter) {
    this.sqs = sqs;
    this.gauge =
        meter.isResolvable() ? meter.get().gaugeBuilder("events.dead").ofLongs().build() : null;
  }

  void watch(final String name, final String queueUrl) {
    queues.put(name, queueUrl);
  }

  @Scheduled(every = "30s")
  void measure() {
    if (gauge == null) {
      return;
    }
    queues.forEach(
        (name, url) -> {
          try {
            gauge.set(count(url), Attributes.of(AttributeKey.stringKey("queue"), name));
          } catch (final SdkException e) {
            LOG.warnf(e, "The dead letters of the queue %s cannot be counted", name);
          }
        });
  }

  /** The number of failed messages behind this queue; none when it has no dead letter queue. */
  long count(final String queueUrl) {
    final String policy = attribute(queueUrl, QueueAttributeName.REDRIVE_POLICY, "{}");
    final Matcher target = TARGET.matcher(policy);
    if (!target.find()) {
      return 0;
    }
    final String deadUrl = sqs.getQueueUrl(q -> q.queueName(target.group(1))).queueUrl();
    return Long.parseLong(
        attribute(deadUrl, QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES, "0"));
  }

  private String attribute(
      final String queueUrl, final QueueAttributeName name, final String otherwise) {
    return sqs.getQueueAttributes(q -> q.queueUrl(queueUrl).attributeNames(name))
        .attributes()
        .getOrDefault(name, otherwise);
  }
}
