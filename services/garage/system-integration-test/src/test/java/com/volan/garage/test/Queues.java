package com.volan.garage.test;

import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sqs.SqsClient;

/** Plays the other services: sends what they would send and hears what they would hear. */
final class Queues {

  private static final String ENDPOINT =
      "http://127.0.0.1:" + System.getProperty("awsPort", "4566");
  private static final String QUEUES = ENDPOINT + "/000000000000/garage-";
  private static final Duration PATIENCE = Duration.ofSeconds(60);
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final SqsClient SQS =
      SqsClient.builder()
          .endpointOverride(URI.create(ENDPOINT))
          .region(Region.EU_CENTRAL_1)
          .credentialsProvider(
              StaticCredentialsProvider.create(AwsBasicCredentials.create("local", "local")))
          .httpClientBuilder(UrlConnectionHttpClient.builder())
          .build();

  /** All events that came so far; a queue gives each only once, and tests look for their own. */
  private static final List<JsonNode> HEARD = new CopyOnWriteArrayList<>();

  private Queues() {}

  static void parcelHasLeft(final UUID eventId, final UUID orderId) {
    final Map<String, Object> event =
        Map.of(
            "id",
            eventId,
            "type",
            "ShipmentDispatched",
            "key",
            orderId,
            "occurredAt",
            "2027-01-01T10:00:00Z",
            "requestId",
            "system-test",
            "payload",
            Map.of());
    try {
      final String body = JSON.writeValueAsString(event);
      SQS.sendMessage(
          m ->
              m.queueUrl(QUEUES + "shipments.fifo")
                  .messageBody(body)
                  .messageGroupId(orderId.toString())
                  // Partners repeat with a new number, so the queue lets both through.
                  .messageDeduplicationId(UUID.randomUUID().toString()));
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Waits until this many events of the order were heard. */
  static List<String> waitForEvents(final UUID orderId, final int count) {
    await().atMost(PATIENCE).until(() -> eventsOf(orderId).size() >= count);
    return eventsOf(orderId);
  }

  static void waitForDeadLetter(final UUID orderId) {
    await()
        .atMost(PATIENCE)
        .until(
            () ->
                SQS
                    .receiveMessage(
                        m -> m.queueUrl(QUEUES + "shipments-dlq.fifo").maxNumberOfMessages(10))
                    .messages()
                    .stream()
                    .anyMatch(m -> m.body().contains(orderId.toString())));
  }

  private static synchronized List<String> eventsOf(final UUID orderId) {
    final String queue = QUEUES + "events-seen.fifo";
    SQS.receiveMessage(m -> m.queueUrl(queue).maxNumberOfMessages(10).waitTimeSeconds(1))
        .messages()
        .forEach(
            m -> {
              HEARD.add(read(m.body()));
              SQS.deleteMessage(d -> d.queueUrl(queue).receiptHandle(m.receiptHandle()));
            });
    final List<String> types = new ArrayList<>();
    HEARD.stream()
        .filter(e -> e.get("key").asText().equals(orderId.toString()))
        .forEach(e -> types.add(e.get("type").asText()));
    return types;
  }

  private static JsonNode read(final String body) {
    try {
      return JSON.readTree(body);
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }
}
