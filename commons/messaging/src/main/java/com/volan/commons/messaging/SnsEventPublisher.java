package com.volan.commons.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.error.SystemUnavailableException;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.Map;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.sns.SnsClient;
import software.amazon.awssdk.services.sns.model.MessageAttributeValue;

@ApplicationScoped
class SnsEventPublisher implements EventPublisher {

  private final SnsClient sns;
  private final ObjectMapper json;
  private final EventsConfig config;

  SnsEventPublisher(final SnsClient sns, final ObjectMapper json, final EventsConfig config) {
    this.sns = sns;
    this.json = json;
    this.config = config;
  }

  @Override
  public void publish(final EventEnvelope event) {
    try {
      final String message = json.writeValueAsString(event);
      sns.publish(
          request ->
              request
                  .topicArn(config.topicArn().orElseThrow())
                  .message(message)
                  .messageGroupId(event.key())
                  .messageDeduplicationId(event.id().toString())
                  // Lets a queue ask only for the types it needs.
                  .messageAttributes(
                      Map.of(
                          "type",
                          MessageAttributeValue.builder()
                              .dataType("String")
                              .stringValue(event.type())
                              .build())));
    } catch (final SdkException e) {
      throw new SystemUnavailableException("event-topic", e);
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }
}
