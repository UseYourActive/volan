package com.volan.garage.integration.google.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.garage.testing.GoogleStandIn;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class GoogleKeyBATest {

  private static final String TOKENS = "https://tokens.example/token";

  @TempDir Path folder;

  private record Given(Path keyFile, URI address) implements GoogleConfig {}

  private static GoogleKeyBA with(final Path file) {
    return new GoogleKeyBA(new Given(file, null), new ObjectMapper());
  }

  @Test
  void withoutAFileThereIsNoKey() {
    assertThat(with(folder.resolve("none.json")).key()).isEmpty();
  }

  @Test
  void theFileOfGoogleIsReadAndItsKeyIsNotInTheText() {
    final var key = with(GoogleStandIn.keyFile(TOKENS)).key().orElseThrow();

    assertThat(key.projectId()).isEqualTo(GoogleStandIn.PROJECT);
    assertThat(key.account()).isEqualTo(GoogleStandIn.ACCOUNT);
    assertThat(key.tokenAddress()).hasToString(TOKENS);
    assertThat(key).hasToString("GoogleKeyDO[projectId=made-up-project]");
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      value = {
        "{\"private_key\": hush} | it cannot be read as JSON",
        "{\"private_key\": \"hush\"} | project_id is missing",
        "{\"project_id\":\"p\",\"client_email\":\"e\",\"token_uri\":\"hush hush\"}"
            + " | token_uri is no address",
        "{\"project_id\":\"p\",\"client_email\":\"e\",\"token_uri\":\"https://t\"}"
            + " | private_key is missing",
        "{\"project_id\":\"p\",\"client_email\":\"e\",\"token_uri\":\"https://t\","
            + "\"private_key\":\"hush\"} | private_key is no RSA key"
      })
  void aFileThatCannotBeUsedStopsTheStartWithoutShowingIt(final String content, final String why)
      throws IOException {
    final Path file = Files.writeString(folder.resolve("key.json"), content);

    assertThatThrownBy(() -> with(file))
        .isInstanceOf(IllegalStateException.class)
        .hasMessage("The key file of Google cannot be used: " + why)
        .hasNoCause();
  }
}
