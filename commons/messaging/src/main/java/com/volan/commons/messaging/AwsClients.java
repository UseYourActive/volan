package com.volan.commons.messaging;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Disposes;
import jakarta.enterprise.inject.Produces;
import java.time.Duration;
import software.amazon.awssdk.awscore.client.builder.AwsClientBuilder;
import software.amazon.awssdk.awscore.client.builder.AwsSyncClientBuilder;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sqs.SqsClient;

/** Without the timeouts one lost connection would stop all sending. */
class AwsClients {

  private static final Duration CONNECT = Duration.ofSeconds(2);
  private static final Duration ANSWER = Duration.ofSeconds(5);

  @Produces
  @ApplicationScoped
  SnsClient sns(final EventsConfig config) {
    return configured(SnsClient.builder(), config, ANSWER).build();
  }

  @Produces
  @ApplicationScoped
  SqsClient sqs(final EventsConfig config) {
    // Reading waits for messages on purpose, so an answer may take that much longer.
    return configured(SqsClient.builder(), config, ANSWER.plus(QueueListeners.WAIT)).build();
  }

  void close(@Disposes final SnsClient client) {
    client.close();
  }

  void close(@Disposes final SqsClient client) {
    client.close();
  }

  private static <B extends AwsClientBuilder<B, C> & AwsSyncClientBuilder<B, C>, C> B configured(
      final B builder, final EventsConfig config, final Duration answer) {
    config.endpoint().ifPresent(builder::endpointOverride);
    return builder
        .region(Region.of(config.region().orElseThrow()))
        .httpClientBuilder(
            UrlConnectionHttpClient.builder().connectionTimeout(CONNECT).socketTimeout(answer));
  }
}
