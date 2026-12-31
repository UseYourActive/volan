package com.volan.garage.test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Instant;
import java.util.Base64;

/**
 * Tokens for the tests from outside. On a computer they are signed with the key that local.mjs
 * made; for another environment the pipeline gives one in TEST_TOKEN.
 */
final class Tokens {

  private static final Path KEY =
      Path.of(System.getProperty("signingKey", "../localdeployment/.local/private-key.pem"));

  private Tokens() {}

  /** Whoever is invited is a member. */
  static String of(final String user) {
    return of(user, "member");
  }

  static String of(final String user, final String role) {
    final String given = System.getenv("TEST_TOKEN");
    return given == null || given.isBlank() ? signed(user, role) : given;
  }

  private static String signed(final String user, final String role) {
    final long now = Instant.now().getEpochSecond();
    final String text =
        encode("{\"alg\":\"RS256\",\"typ\":\"JWT\",\"kid\":\"local\"}")
            + "."
            + encode(
                """
                {"iss":"https://local-identity","aud":"volan","sub":"%1$s",\
                "preferred_username":"%1$s","iat":%3$d,"exp":%4$d,\
                "realm_access":{"roles":["%2$s"]}}"""
                    .formatted(user, role, now, now + 600));
    try {
      final Signature signature = Signature.getInstance("SHA256withRSA");
      signature.initSign(key());
      signature.update(text.getBytes(StandardCharsets.US_ASCII));
      return text + "." + encode(signature.sign());
    } catch (final GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }

  private static PrivateKey key() throws GeneralSecurityException {
    try {
      final String body = Files.readString(KEY).replaceAll("-----[^-]+-----|\\s", "");
      return KeyFactory.getInstance("RSA")
          .generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(body)));
    } catch (final IOException e) {
      throw new IllegalStateException(
          "No key to sign with. Start the service first: node localdeployment/local.mjs up", e);
    }
  }

  private static String encode(final String text) {
    return encode(text.getBytes(StandardCharsets.UTF_8));
  }

  private static String encode(final byte[] bytes) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }
}
