package com.volan.garage.test;

import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.Message;

/** Plays the other services: hears what they would hear. */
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

  /** Waits until this many events about this car were heard. */
  static List<String> waitForEvents(final UUID key, final int count) {
    await().atMost(PATIENCE).until(() -> eventsOf(key).size() >= count);
    return eventsOf(key);
  }

  private static synchronized List<String> eventsOf(final UUID key) {
    // Everything that is there at once: a load test leaves thousands of events in front of ours.
    int waitSeconds = 1;
    while (hearSome(waitSeconds)) {
      waitSeconds = 0;
    }
    final List<String> types = new ArrayList<>();
    HEARD.stream()
        .filter(e -> e.get("key").asText().equals(key.toString()))
        .forEach(e -> types.add(e.get("type").asText()));
    return types;
  }

  private static boolean hearSome(final int waitSeconds) {
    final String queue = QUEUES + "events-seen.fifo";
    final List<Message> messages =
        SQS.receiveMessage(
                m -> m.queueUrl(queue).maxNumberOfMessages(10).waitTimeSeconds(waitSeconds))
            .messages();
    for (final Message m : messages) {
      HEARD.add(read(m.body()));
      SQS.deleteMessage(d -> d.queueUrl(queue).receiptHandle(m.receiptHandle()));
    }
    return !messages.isEmpty();
  }

  private static JsonNode read(final String body) {
    try {
      return JSON.readTree(body);
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }
}
