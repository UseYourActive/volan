package com.volan.commons.messaging;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.net.URI;
import java.util.Map;
import org.testcontainers.containers.GenericContainer;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.QueueAttributeName;

/** A real topic that feeds a real queue, in a container. */
public class LocalAws implements QuarkusTestResourceLifecycleManager {

  private static final int PORT = 4566;
  private static final StaticCredentialsProvider ANYBODY =
      StaticCredentialsProvider.create(AwsBasicCredentials.create("test", "test"));

  private final GenericContainer<?> floci =
      new GenericContainer<>(
              "floci/floci@sha256:a1e100040c3930a17ac3cf475a26688bd9c11b87ddfed37a3064259312338687")
          .withExposedPorts(PORT);

  @Override
  public Map<String, String> start() {
    floci.start();
    final URI endpoint = URI.create("http://127.0.0.1:" + floci.getMappedPort(PORT));
    System.setProperty("aws.accessKeyId", "test");
    System.setProperty("aws.secretAccessKey", "test");
    try (SqsClient sqs =
            SqsClient.builder()
                .endpointOverride(endpoint)
                .region(Region.EU_CENTRAL_1)
                .credentialsProvider(ANYBODY)
                .httpClientBuilder(UrlConnectionHttpClient.builder())
                .build();
        SnsClient sns =
            SnsClient.builder()
                .endpointOverride(endpoint)
                .region(Region.EU_CENTRAL_1)
                .credentialsProvider(ANYBODY)
                .httpClientBuilder(UrlConnectionHttpClient.builder())
                .build()) {
      final String queueUrl =
          endpoint
              + URI.create(
                      sqs.createQueue(
                              q ->
                                  q.queueName("events.fifo")
                                      .attributes(
                                          Map.of(
                                              QueueAttributeName.FIFO_QUEUE, "true",
                                              QueueAttributeName.VISIBILITY_TIMEOUT, "2")))
                          .queueUrl())
                  .getPath();
      final String queueArn =
          sqs.getQueueAttributes(
                  q -> q.queueUrl(queueUrl).attributeNames(QueueAttributeName.QUEUE_ARN))
              .attributes()
              .get(QueueAttributeName.QUEUE_ARN);
      final String topicArn =
          sns.createTopic(t -> t.name("events.fifo").attributes(Map.of("FifoTopic", "true")))
              .topicArn();
      sns.subscribe(
          s ->
              s.topicArn(topicArn)
                  .protocol("sqs")
                  .endpoint(queueArn)
                  .attributes(Map.of("RawMessageDelivery", "true")));
      return Map.of(
          "volan.events.way",
          "aws",
          "volan.events.topic-arn",
          topicArn,
          "volan.events.region",
          Region.EU_CENTRAL_1.id(),
          "volan.events.endpoint",
          endpoint.toString(),
          "test.queue-url",
          queueUrl);
    }
  }

  @Override
  public void stop() {
    floci.stop();
  }
}
