package com.volan.garage.integration.google.control;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.garage.integration.google.entity.GoogleKeyDO;
import com.volan.garage.integration.google.exceptions.GoogleCallException;
import io.smallrye.jwt.build.Jwt;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.net.URLEncoder;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/** Signs in at Google with the key, and keeps the token until shortly before it ends. */
@ApplicationScoped
public class GoogleTokenClient {

  private static final String SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
  private static final String GRANT = "urn:ietf:params:oauth:grant-type:jwt-bearer";
  private static final Duration SIGNED_FOR = Duration.ofMinutes(5);

  /** A token that ends on the way would be refused. */
  private static final Duration SPARE = Duration.ofMinutes(1);

  private static final int OK = 200;

  private final GoogleHttpClient http;
  private final GoogleAnswerMapper answers;
  private final ObjectMapper json;
  private final Clock clock;

  private String token;
  private Instant goodUntil = Instant.MIN;

  public GoogleTokenClient(
      final GoogleHttpClient http,
      final GoogleAnswerMapper answers,
      final ObjectMapper json,
      final Clock clock) {
    this.http = http;
    this.answers = answers;
    this.json = json;
    this.clock = clock;
  }

  /**
   * @throws GoogleCallException when Google gives none
   */
  public synchronized String token(final GoogleKeyDO key) {
    final Instant now = clock.instant();
    if (!now.isBefore(goodUntil)) {
      final JsonNode answer = ask(key, now);
      token = answer.path("access_token").asText();
      goodUntil = now.plusSeconds(answer.path("expires_in").asLong()).minus(SPARE);
    }
    return token;
  }

  /** The next message asks for a new one. */
  public synchronized void forget() {
    goodUntil = Instant.MIN;
  }

  private JsonNode ask(final GoogleKeyDO key, final Instant now) {
    final HttpRequest request =
        HttpRequest.newBuilder(key.tokenAddress())
            .header("Content-Type", "application/x-www-form-urlencoded")
            .POST(
                HttpRequest.BodyPublishers.ofString(
                    "grant_type="
                        + URLEncoder.encode(GRANT, StandardCharsets.UTF_8)
                        + "&assertion="
                        + signed(key, now)))
            .build();
    final HttpResponse<String> response;
    try {
      response = http.send(request);
    } catch (final IOException e) {
      throw new GoogleCallException(answers.ofSilence("no token, " + e.getMessage()));
    }
    final JsonNode answer = response.statusCode() == OK ? read(response.body()) : null;
    if (answer == null || answer.path("access_token").asText().isEmpty()) {
      throw new GoogleCallException(
          answers.ofNoToken(
              response.statusCode(),
              response.body(),
              response.headers().firstValue("Retry-After")));
    }
    return answer;
  }

  private static String signed(final GoogleKeyDO key, final Instant now) {
    return Jwt.issuer(key.account())
        .audience(key.tokenAddress().toString())
        .claim("scope", SCOPE)
        .issuedAt(now)
        .expiresAt(now.plus(SIGNED_FOR))
        .sign(key.privateKey());
  }

  private JsonNode read(final String body) {
    try {
      return json.readTree(body);
    } catch (final JsonProcessingException _) {
      return null;
    }
  }
}
