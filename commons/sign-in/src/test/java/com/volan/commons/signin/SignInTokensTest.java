package com.volan.commons.signin;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.volan.commons.error.SystemUnavailableException;
import com.volan.commons.test.TestIdentity;
import io.smallrye.jwt.auth.principal.JWTAuthContextInfo;
import io.smallrye.jwt.auth.principal.ParseException;
import io.smallrye.jwt.build.Jwt;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SignInTokensTest {

  private final TestIdentity identity = new TestIdentity();
  private final WireMockServer signIn =
      new WireMockServer(WireMockConfiguration.options().dynamicPort());
  private final SignInTokens tokens = new SignInTokens();
  private String keysInAFile;

  @BeforeEach
  void start() {
    keysInAFile = identity.start().get("TOKEN_KEYS_URL");
    signIn.start();
  }

  @AfterEach
  void stop() {
    signIn.stop();
    identity.stop();
  }

  @Test
  void aValidTokenNamesItsPersonAndAForgedOneIsRefused() throws Exception {
    publish(200, Files.readString(Path.of(URI.create(keysInAFile))));
    final JWTAuthContextInfo settings = settings(signIn.baseUrl() + "/keys");

    assertThat(tokens.parse(TestIdentity.token("anna"), settings).getSubject()).isEqualTo("anna");

    final String token = TestIdentity.token("anna");
    final String signatureOfAnother = TestIdentity.token("boris").split("\\.")[2];
    final String forged = token.substring(0, token.lastIndexOf('.') + 1) + signatureOfAnother;
    assertThatThrownBy(() -> tokens.parse(forged, settings)).isInstanceOf(ParseException.class);
  }

  /** A set without a usable key counts as none: it would be kept for an hour. */
  @ParameterizedTest
  @ValueSource(
      strings = {
        "<html></html>",
        "",
        "{}",
        "[]",
        "{\"keys\":7}",
        "{\"keys\":[]}",
        "{\"keys\":[7]}"
      })
  void whatHoldsNoKeyIsNoUsableAnswer(final String body) {
    publish(200, body);

    assertTheSignInIsAway();
  }

  @Test
  void anotherStatusIsNoUsableAnswer() {
    publish(500, "");

    assertTheSignInIsAway();
  }

  @Test
  void aKeyInAFileIsLeftToTheLibrary() throws Exception {
    assertThat(tokens.parse(TestIdentity.token("anna"), settings(keysInAFile)).getSubject())
        .isEqualTo("anna");
  }

  @Test
  void anUnknownKeyMakesItFetchOnceMoreButNotAgainSoonAfter() throws Exception {
    final JWTAuthContextInfo settings = settings(signIn.baseUrl() + "/keys");
    publishKeyNamed(TestIdentity.KEY_ID);
    tokens.parse(TestIdentity.token("anna"), settings);

    publishKeyNamed("second");
    waitUntilTheLibraryFetchesAgain();
    assertThat(tokens.parse(tokenWithKey("second"), settings).getSubject()).isEqualTo("anna");

    publishKeyNamed("third");
    waitUntilTheLibraryFetchesAgain();
    final String third = tokenWithKey("third");
    assertThatThrownBy(() -> tokens.parse(third, settings)).isInstanceOf(ParseException.class);
    signIn.verify(2, getRequestedFor(urlEqualTo("/keys")));
  }

  private void publishKeyNamed(final String keyId) throws IOException {
    final String keys = Files.readString(Path.of(URI.create(keysInAFile)));
    publish(200, keys.replace("\"kid\":\"" + TestIdentity.KEY_ID, "\"kid\":\"" + keyId));
  }

  private static String tokenWithKey(final String keyId) {
    return TestIdentity.signed(
        Jwt.issuer(TestIdentity.ISSUER).subject("anna").expiresIn(300), keyId);
  }

  /** While it has keys, the library does not fetch twice within 300 ms. */
  private static void waitUntilTheLibraryFetchesAgain() {
    final long before = System.nanoTime();
    await().until(() -> System.nanoTime() - before > Duration.ofMillis(400).toNanos());
  }

  private void assertTheSignInIsAway() {
    final JWTAuthContextInfo settings = settings(signIn.baseUrl() + "/keys");
    final String token = TestIdentity.token("anna");
    assertThatThrownBy(() -> tokens.parse(token, settings))
        .isInstanceOfSatisfying(
            SystemUnavailableException.class, e -> assertThat(e.system()).isEqualTo("sign-in"));
  }

  private void publish(final int status, final String body) {
    signIn.stubFor(get("/keys").willReturn(aResponse().withStatus(status).withBody(body)));
  }

  private static JWTAuthContextInfo settings(final String location) {
    return new JWTAuthContextInfo(location, TestIdentity.ISSUER);
  }
}
