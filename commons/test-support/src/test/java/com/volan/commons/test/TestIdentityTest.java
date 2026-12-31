package com.volan.commons.test;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigInteger;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.RSAPublicKeySpec;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class TestIdentityTest {

  private final TestIdentity identity = new TestIdentity();
  private PublicKey key;

  @BeforeEach
  void startAndReadThePublishedKey() throws Exception {
    final Path file = Path.of(URI.create(identity.start().get("TOKEN_KEYS_URL")));
    final String keys = Files.readString(file);
    key =
        KeyFactory.getInstance("RSA")
            .generatePublic(new RSAPublicKeySpec(number(keys, "n"), number(keys, "e")));
  }

  @AfterEach
  void stop() {
    identity.stop();
  }

  @Test
  void aTokenFitsThePublishedKeyAndNamesTheUser() throws Exception {
    final String[] parts = TestIdentity.token("anna", "customer").split("\\.");

    final Signature signature = Signature.getInstance("SHA256withRSA");
    signature.initVerify(key);
    signature.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.UTF_8));
    assertThat(signature.verify(Base64.getUrlDecoder().decode(parts[2]))).isTrue();
    assertThat(claims(parts))
        .contains("\"sub\":\"anna\"", "\"iss\":\"" + TestIdentity.ISSUER + "\"")
        .contains("\"roles\":[\"customer\"]", "\"aud\":\"volan\"");
  }

  @Test
  void aTokenForAnotherSystemNamesThatSystem() {
    assertThat(claims(TestIdentity.tokenFor("other", "anna").split("\\.")))
        .contains("\"aud\":\"other\"");
  }

  @Test
  void aNameCanDifferFromTheNumberOfThePerson() {
    assertThat(claims(TestIdentity.tokenNamed("anna@example.com", "4711", "member").split("\\.")))
        .contains("\"sub\":\"4711\"", "\"preferred_username\":\"anna@example.com\"")
        .contains("\"roles\":[\"member\"]", "\"aud\":\"volan\"");
  }

  private static String claims(final String... parts) {
    return new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
  }

  private static BigInteger number(final String keys, final String name) {
    final Matcher found = Pattern.compile("\"" + name + "\":\"([^\"]+)\"").matcher(keys);
    assertThat(found.find()).isTrue();
    return new BigInteger(1, Base64.getUrlDecoder().decode(found.group(1)));
  }
}
