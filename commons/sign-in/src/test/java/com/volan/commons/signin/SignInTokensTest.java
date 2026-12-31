package com.volan.commons.signin;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import com.volan.commons.error.SystemUnavailableException;
import com.volan.commons.test.TestIdentity;
import io.smallrye.jwt.auth.principal.JWTAuthContextInfo;
import io.smallrye.jwt.auth.principal.ParseException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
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
