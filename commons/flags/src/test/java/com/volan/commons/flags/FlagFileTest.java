package com.volan.commons.flags;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.flags.LogLines.Line;
import dev.openfeature.sdk.ImmutableContext;
import dev.openfeature.sdk.Value;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FlagFileTest {

  private static final String CONTENT =
      """
      { "flags": {
        "new-prices": {
          "state": "ENABLED", "variants": { "on": true, "off": false }, "defaultVariant": "on" },
        "greeting": {
          "state": "ENABLED", "variants": { "short": "hi" }, "defaultVariant": "short" },
        "rows": {
          "state": "ENABLED", "variants": { "many": 50 }, "defaultVariant": "many" },
        "share": {
          "state": "ENABLED", "variants": { "quarter": 0.25 }, "defaultVariant": "quarter" },
        "limits": {
          "state": "ENABLED", "variants": { "high": { "cars": 7 } }, "defaultVariant": "high" } } }
      """;

  @TempDir Path folder;

  private Path file;
  private FlagFile flags;
  private LogLines log;

  @BeforeEach
  void listen() {
    file = folder.resolve("flags.json");
    flags = new FlagFile(new EveryQuestionLooks(Optional.of(file)));
    log = LogLines.of(FlagFile.class);
  }

  @AfterEach
  void stopListening() {
    log.close();
  }

  @Test
  void aFileThatIsMissingFromTheStartIsOneWarning() {
    newPrices();
    assertThat(log.takeNew())
        .containsExactly(
            new Line(
                LogLines.WARNING,
                "There is no " + file + ", so every flag has the value in the code"));

    newPrices();
    assertThat(log.takeNew()).isEmpty();
  }

  @Test
  void aFileThatIsBrokenFromTheStartIsOneError() throws IOException {
    Files.writeString(file, "{ \"flags\": ");

    newPrices();
    assertThat(log.takeNew()).containsExactly(cannotBeRead());

    newPrices();
    assertThat(log.takeNew()).isEmpty();
  }

  @Test
  void aFileThatIsDeletedLaterIsOneErrorAndTheLastGoodValueStays() throws IOException {
    Files.writeString(file, CONTENT);
    assertThat(newPrices()).isTrue();
    log.takeNew();

    Files.delete(file);

    assertThat(newPrices()).isTrue();
    assertThat(log.takeNew()).containsExactly(cannotBeRead());
    assertThat(newPrices()).isTrue();
    assertThat(log.takeNew()).isEmpty();
  }

  @Test
  void anUnchangedFileIsReportedOnlyOnce() throws IOException {
    Files.writeString(file, CONTENT);

    assertThat(newPrices()).isTrue();
    assertThat(log.takeNew()).containsExactly(read());

    assertThat(newPrices()).isTrue();
    assertThat(log.takeNew()).isEmpty();
  }

  @Test
  void theSameContentIsReportedAgainAfterAFault() throws IOException {
    Files.writeString(file, CONTENT);
    newPrices();
    Files.delete(file);
    newPrices();
    log.takeNew();

    Files.writeString(file, CONTENT);

    assertThat(newPrices()).isTrue();
    assertThat(log.takeNew()).containsExactly(read());
    assertThat(newPrices()).isTrue();
    assertThat(log.takeNew()).isEmpty();
  }

  @Test
  void theProviderIsCalledFile() {
    assertThat(flags.getMetadata().getName()).isEqualTo("file");
  }

  @Test
  void aTextComesFromTheFile() throws IOException {
    Files.writeString(file, CONTENT);

    assertThat(flags.getStringEvaluation("greeting", "safe", new ImmutableContext()).getValue())
        .isEqualTo("hi");
  }

  @Test
  void aWholeNumberComesFromTheFile() throws IOException {
    Files.writeString(file, CONTENT);

    assertThat(flags.getIntegerEvaluation("rows", 1, new ImmutableContext()).getValue())
        .isEqualTo(50);
  }

  @Test
  void aDecimalNumberComesFromTheFile() throws IOException {
    Files.writeString(file, CONTENT);

    assertThat(flags.getDoubleEvaluation("share", 1.0, new ImmutableContext()).getValue())
        .isEqualTo(0.25);
  }

  @Test
  void anObjectComesFromTheFile() throws IOException {
    Files.writeString(file, CONTENT);

    final Value limits =
        flags.getObjectEvaluation("limits", new Value("safe"), new ImmutableContext()).getValue();

    assertThat(limits.isStructure()).isTrue();
    assertThat(limits.asStructure().getValue("cars").asInteger()).isEqualTo(7);
  }

  /**
   * Null when there are no flags yet: the safe value then comes from the client in {@link Flags}.
   */
  private Boolean newPrices() {
    return flags.getBooleanEvaluation("new-prices", false, new ImmutableContext()).getValue();
  }

  private Line read() {
    return new Line(LogLines.INFO, "Flags read from " + file);
  }

  private Line cannotBeRead() {
    return new Line(
        LogLines.ERROR, "The flags in " + file + " cannot be read, the last good ones stay");
  }

  private record EveryQuestionLooks(Optional<Path> file) implements FlagsConfig {

    @Override
    public Duration lookEvery() {
      return Duration.ZERO;
    }
  }
}
