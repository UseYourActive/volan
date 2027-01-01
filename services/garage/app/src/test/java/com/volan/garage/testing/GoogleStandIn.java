package com.volan.garage.testing;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.containing;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.client.ResponseDefinitionBuilder;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.github.tomakehurst.wiremock.stubbing.Scenario;
import com.github.tomakehurst.wiremock.verification.LoggedRequest;
import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.NoSuchAlgorithmException;
import java.security.PublicKey;
import java.time.Duration;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Plays the sign-in and the messages of Google, and keeps what the service really sent. */
public class GoogleStandIn implements QuarkusTestResourceLifecycleManager {

  public static final String PROJECT = "made-up-project";
  public static final String ACCOUNT = "messages@made-up-project.example";
  public static final String TOKEN = "made-up-token-of-google";

  private static final String MESSAGES = "/v1/projects/" + PROJECT + "/messages:send";
  private static final int HANGS_MILLIS = (int) Duration.ofSeconds(20).toMillis();

  private static WireMockServer server;
  private static KeyPair pair;

  /** The four public values, under the names of the environment. */
  public static Map<String, String> publicValues() {
    return Map.of(
        "FIREBASE_PROJECT_ID", PROJECT,
        "FIREBASE_APPLICATION_ID", "made-up-application",
        "FIREBASE_API_KEY", "made-up-value",
        "FIREBASE_SENDER_ID", "made-up-sender");
  }

  @Override
  public Map<String, String> start() {
    server = new WireMockServer(WireMockConfiguration.options().dynamicPort());
    server.start();
    reset();
    final Map<String, String> settings = new HashMap<>(publicValues());
    settings.put("google.messages.address", server.baseUrl());
    settings.put("FIREBASE_KEY_FILE", keyFile(server.baseUrl() + "/token").toString());
    return settings;
  }

  @Override
  public void stop() {
    server.stop();
  }

  /**
   * A key file as Google makes it, with a new key that nothing else knows. The label is put in,
   * because a whole frame in the source looks like a real key to the check of secrets.
   */
  public static Path keyFile(final String tokenAddress) {
    try {
      final KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
      generator.initialize(2048);
      pair = generator.generateKeyPair();
      final Path file =
          Files.createTempFile(
              Files.createDirectories(Path.of("target")).toAbsolutePath(), "google", ".json");
      file.toFile().deleteOnExit();
      return Files.writeString(
          file,
          """
          {"type":"service_account","project_id":"%1$s","client_email":"%2$s","token_uri":"%3$s",
           "private_key":"-----BEGIN %5$s-----\\n%4$s\\n-----END %5$s-----\\n"}
          """
              .formatted(PROJECT, ACCOUNT, tokenAddress, keyText(), "PRIVATE KEY"));
    } catch (final NoSuchAlgorithmException | IOException e) {
      throw new IllegalStateException(e);
    }
  }

  /** What may never be in a log. */
  public static String keyText() {
    return Base64.getEncoder().encodeToString(pair.getPrivate().getEncoded());
  }

  public static PublicKey publicKey() {
    return pair.getPublic();
  }

  /** Everything works, and nothing was sent yet. */
  public static void reset() {
    server.resetAll();
    giveTokens();
    answer(ok());
  }

  public static void giveTokens() {
    answerToTheKey(
        200, "{\"access_token\":\"" + TOKEN + "\",\"expires_in\":3599,\"token_type\":\"Bearer\"}");
  }

  public static void answerToTheKey(final int status, final String body) {
    server.stubFor(
        post(urlEqualTo("/token")).willReturn(aResponse().withStatus(status).withBody(body)));
  }

  /** Every message gets this answer. */
  public static void answer(final ResponseDefinitionBuilder answer) {
    server.stubFor(post(urlEqualTo(MESSAGES)).willReturn(answer));
  }

  /** Only messages to this address get this answer. */
  public static void answerFor(final String address, final ResponseDefinitionBuilder answer) {
    server.stubFor(
        post(urlEqualTo(MESSAGES)).withRequestBody(containing(address)).willReturn(answer));
  }

  /** So many times this answer, then a good one. */
  public static void answerFirst(final int times, final ResponseDefinitionBuilder answer) {
    for (int i = 0; i <= times; i++) {
      server.stubFor(
          post(urlEqualTo(MESSAGES))
              .inScenario("first")
              .whenScenarioStateIs(i == 0 ? Scenario.STARTED : "after " + i)
              .willSetStateTo("after " + (i + 1))
              .willReturn(i == times ? ok() : answer));
    }
  }

  /** Accepts the call and does not answer. */
  public static void hang() {
    answer(ok().withFixedDelay(HANGS_MILLIS));
  }

  public static ResponseDefinitionBuilder ok() {
    return aResponse().withStatus(200).withBody("{\"name\":\"projects/p/messages/1\"}");
  }

  /** A refusal as Google writes it. This one repeats the address, which ours must not. */
  public static ResponseDefinitionBuilder refusal(
      final int status, final String code, final String address) {
    return aResponse()
        .withStatus(status)
        .withBody(
            """
            {"error":{"code":%d,"message":"Something about %s","status":"%s","details":[
              {"@type":"type.googleapis.com/google.firebase.fcm.v1.FcmError","errorCode":"%s"}]}}
            """
                .formatted(status, address, code, code));
  }

  /** The bodies of all messages since the last reset, in the order they came. */
  public static List<String> messages() {
    return server.findAll(postRequestedFor(urlEqualTo(MESSAGES))).stream()
        .map(LoggedRequest::getBodyAsString)
        .toList();
  }

  public static List<String> tokensOfTheMessages() {
    return server.findAll(postRequestedFor(urlEqualTo(MESSAGES))).stream()
        .map(request -> request.getHeader("Authorization"))
        .toList();
  }

  /** What the service sent to get a token. */
  public static List<String> questionsForAToken() {
    return server.findAll(postRequestedFor(urlEqualTo("/token"))).stream()
        .map(LoggedRequest::getBodyAsString)
        .toList();
  }
}
