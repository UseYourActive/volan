package com.volan.garage.integration.google.control;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.garage.integration.google.entity.GoogleKeyDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Base64;
import java.util.Optional;

/**
 * Reads the key file once. What is wrong with it is said without its content and without a cause,
 * because the text of a cause could show a part of the key.
 */
@ApplicationScoped
public class GoogleKeyBA {

  private final GoogleKeyDO key;

  public GoogleKeyBA(final GoogleConfig config, final ObjectMapper json) {
    final Path file = config.keyFile();
    this.key = Files.exists(file) ? read(file, json) : null;
  }

  /** Empty when there is no file. */
  public Optional<GoogleKeyDO> key() {
    return Optional.ofNullable(key);
  }

  private static GoogleKeyDO read(final Path file, final ObjectMapper json) {
    final JsonNode values;
    try {
      values = json.readTree(Files.readAllBytes(file));
    } catch (final IOException _) {
      throw unusable("it cannot be read as JSON");
    }
    return new GoogleKeyDO(
        text(values, "project_id"),
        text(values, "client_email"),
        address(text(values, "token_uri")),
        privateKey(text(values, "private_key")));
  }

  private static String text(final JsonNode values, final String name) {
    final String value = values.path(name).asText("");
    if (value.isBlank()) {
      throw unusable(name + " is missing");
    }
    return value;
  }

  private static URI address(final String text) {
    try {
      return URI.create(text);
    } catch (final IllegalArgumentException _) {
      throw unusable("token_uri is no address");
    }
  }

  private static PrivateKey privateKey(final String pem) {
    final String body = pem.replaceAll("-----(BEGIN|END) PRIVATE KEY-----|\\s", "");
    try {
      return KeyFactory.getInstance("RSA")
          .generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(body)));
    } catch (final GeneralSecurityException | IllegalArgumentException _) {
      throw unusable("private_key is no RSA key");
    }
  }

  private static IllegalStateException unusable(final String why) {
    return new IllegalStateException("The key file of Google cannot be used: " + why);
  }
}
