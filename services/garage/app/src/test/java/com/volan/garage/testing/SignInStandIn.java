package com.volan.garage.testing;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.any;
import static com.github.tomakehurst.wiremock.client.WireMock.anyRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.anyUrl;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.client.ResponseDefinitionBuilder;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.volan.commons.test.TestIdentity;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

/**
 * Publishes the keys of the tests over HTTP, as the sign-in does, and can be away in several ways.
 * It hangs from its start on, so the service begins without keys.
 */
public class SignInStandIn extends TestIdentity {

  /** Longer than anybody may wait for an answer of the service. */
  private static final int HANGS_MILLIS = (int) Duration.ofSeconds(20).toMillis();

  private static WireMockServer server;
  private static String keySet;
  private static int port;

  @Override
  public Map<String, String> start() {
    final Map<String, String> settings = new HashMap<>(super.start());
    try {
      keySet = Files.readString(Path.of(URI.create(settings.get("TOKEN_KEYS_URL"))));
    } catch (final IOException e) {
      throw new IllegalStateException(e);
    }
    listenOn(0);
    port = server.port();
    hang();
    settings.put("TOKEN_KEYS_URL", server.baseUrl() + "/keys");
    return settings;
  }

  @Override
  public void stop() {
    server.stop();
    super.stop();
  }

  private static void listenOn(final int wanted) {
    server = new WireMockServer(WireMockConfiguration.options().port(wanted));
    server.start();
  }

  /** Accepts the call and does not answer. */
  public static void hang() {
    answer(keys().withFixedDelay(HANGS_MILLIS));
  }

  public static void fail() {
    answer(aResponse().withStatus(500));
  }

  public static void answerWithAPage() {
    answer(aResponse().withHeader("Content-Type", "text/html").withBody("<html></html>"));
  }

  /** Nothing listens at the address any more. */
  public static void disappear() {
    server.stop();
  }

  /** Publishes keys that run out after a second, so that no test waits an hour for it. */
  public static void publishForASecond() {
    if (!server.isRunning()) {
      listenOn(port);
    }
    answer(keys().withHeader("Cache-Control", "max-age=1"));
  }

  /** Publishes keys as Keycloak does, without saying how long they are good. */
  public static void publish() {
    answer(keys());
  }

  /** How often somebody asked for the keys since the stand-in last changed what it does. */
  public static int fetches() {
    return server.countRequestsMatching(anyRequestedFor(anyUrl()).build()).getCount();
  }

  private static ResponseDefinitionBuilder keys() {
    return aResponse().withHeader("Content-Type", "application/json").withBody(keySet);
  }

  private static void answer(final ResponseDefinitionBuilder answer) {
    server.resetAll();
    server.stubFor(any(anyUrl()).willReturn(answer));
  }
}
