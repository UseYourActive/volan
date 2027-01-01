package com.volan.garage.integration.google.control;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.garage.integration.google.entity.GoogleAnswerDO;
import com.volan.garage.integration.google.entity.GoogleKeyDO;
import com.volan.garage.integration.google.exceptions.GoogleCallException;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

/** The interface v1 of Firebase Cloud Messaging. */
@ApplicationScoped
public class GoogleMessagesClient {

  private static final int UNAUTHORIZED = 401;

  /** Everything Google learns beside the address. */
  private static final Map<String, String> DATA = Map.of("look", "now");

  private static final Map<String, String> ANDROID = Map.of("priority", "HIGH", "ttl", "86400s");

  private final GoogleConfig config;
  private final GoogleHttpClient http;
  private final GoogleTokenClient tokens;
  private final GoogleAnswerMapper answers;
  private final ObjectMapper json;

  public GoogleMessagesClient(
      final GoogleConfig config,
      final GoogleHttpClient http,
      final GoogleTokenClient tokens,
      final GoogleAnswerMapper answers,
      final ObjectMapper json) {
    this.config = config;
    this.http = http;
    this.tokens = tokens;
    this.answers = answers;
    this.json = json;
  }

  public GoogleAnswerDO sendLook(final GoogleKeyDO key, final String address) {
    try {
      final HttpResponse<String> response = http.send(request(key, address));
      if (response.statusCode() == UNAUTHORIZED) {
        tokens.forget();
      }
      return answers.ofMessage(
          response.statusCode(), response.body(), response.headers().firstValue("Retry-After"));
    } catch (final GoogleCallException e) {
      return e.answer();
    } catch (final IOException e) {
      return answers.ofSilence(e.getMessage());
    }
  }

  private HttpRequest request(final GoogleKeyDO key, final String address) throws IOException {
    final Map<String, Object> message =
        Map.of("message", Map.of("token", address, "data", DATA, "android", ANDROID));
    return HttpRequest.newBuilder(
            URI.create(config.address() + "/v1/projects/" + key.projectId() + "/messages:send"))
        .header("Authorization", "Bearer " + tokens.token(key))
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(message)))
        .build();
  }
}
