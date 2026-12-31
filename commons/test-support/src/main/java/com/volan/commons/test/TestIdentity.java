package com.volan.commons.test;

import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import io.smallrye.jwt.build.Jwt;
import io.smallrye.jwt.build.JwtClaimsBuilder;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * Plays the identity provider in tests. The service checks real signed tokens, so no test needs a
 * way around the sign-in.
 */
public class TestIdentity implements QuarkusTestResourceLifecycleManager {

  public static final String ISSUER = "https://test-identity";

  /** The key is made for each run and lives only in memory and in this property. */
  private static final String PROPERTY = "volan.test.signing-key";

  public static final String KEY_ID = "test";

  @Override
  public Map<String, String> start() {
    try {
      final KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
      generator.initialize(2048);
      final KeyPair pair = generator.generateKeyPair();
      System.setProperty(
          PROPERTY, Base64.getEncoder().encodeToString(pair.getPrivate().getEncoded()));
      return Map.of("TOKEN_ISSUER", ISSUER, "TOKEN_KEYS_URL", publicKeys(pair).toUri().toString());
    } catch (final GeneralSecurityException | IOException e) {
      throw new IllegalStateException(e);
    }
  }

  @Override
  public void stop() {
    System.clearProperty(PROPERTY);
  }

  /** A valid token, as the identity provider would give it to this user. */
  public static String token(final String user, final String... roles) {
    return tokenFor("volan", user, roles);
  }

  /** A token that is signed correctly but meant for another system. */
  public static String tokenFor(final String audience, final String user, final String... roles) {
    return signed(audience, user, user, roles);
  }

  /**
   * A token of a person whose name is not their number: the name can change, the number cannot.
   *
   * @param subject the number, or null for a token that has none
   */
  public static String tokenNamed(final String name, final String subject, final String... roles) {
    return signed("volan", subject, name, roles);
  }

  private static String signed(
      final String audience, final String subject, final String name, final String... roles) {
    final var claims = Jwt.issuer(ISSUER).audience(audience).preferredUserName(name);
    if (subject != null) {
      claims.subject(subject);
    }
    return signed(
        claims.claim("realm_access", Map.of("roles", List.of(roles))).expiresIn(300), KEY_ID);
  }

  /** A token with exactly these claims, signed correctly, that names this key as its own. */
  public static String signed(final JwtClaimsBuilder claims, final String keyId) {
    return claims.jws().keyId(keyId).sign(privateKey());
  }

  private static Path publicKeys(final KeyPair pair) throws IOException {
    final RSAPublicKey key = (RSAPublicKey) pair.getPublic();
    // Not in the folder for temporary files, which everybody on the computer may write to
    final Path file =
        Files.createTempFile(
            Files.createDirectories(Path.of("target")).toAbsolutePath(), "test-identity", ".json");
    file.toFile().deleteOnExit();
    return Files.writeString(
        file,
        """
        {"keys":[{"kty":"RSA","use":"sig","alg":"RS256","kid":"%s","n":"%s","e":"%s"}]}
        """
            .formatted(
                KEY_ID,
                encode(key.getModulus().toByteArray()),
                encode(key.getPublicExponent().toByteArray())),
        StandardCharsets.UTF_8);
  }

  /** A number in a key set has no sign byte in front. */
  private static String encode(final byte[] number) {
    final int start = number[0] == 0 ? 1 : 0;
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString(java.util.Arrays.copyOfRange(number, start, number.length));
  }

  private static PrivateKey privateKey() {
    try {
      return KeyFactory.getInstance("RSA")
          .generatePrivate(
              new PKCS8EncodedKeySpec(Base64.getDecoder().decode(System.getProperty(PROPERTY))));
    } catch (final GeneralSecurityException e) {
      throw new IllegalStateException(e);
    }
  }
}
