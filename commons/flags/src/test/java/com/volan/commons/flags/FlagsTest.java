package com.volan.commons.flags;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FlagsTest {

  @TempDir Path folder;

  @Test
  void theFileDecides() throws IOException {
    final Flags flags = flags(file("on"), Duration.ZERO);

    assertThat(flags.isOn("new-prices", false)).isTrue();
  }

  @Test
  void aChangedFileIsNoticedWhileTheServiceRuns() throws IOException {
    final Path file = file("on");
    final Flags flags = flags(file, Duration.ZERO);
    assertThat(flags.isOn("new-prices", false)).isTrue();

    Files.writeString(file, content("off"));

    assertThat(flags.isOn("new-prices", true)).isFalse();
  }

  @Test
  void theFileIsNotReadForEveryQuestion() throws IOException {
    final Path file = file("on");
    final Flags flags = flags(file, Duration.ofHours(1));
    assertThat(flags.isOn("new-prices", false)).isTrue();

    Files.writeString(file, content("off"));

    assertThat(flags.isOn("new-prices", false)).isTrue();
  }

  @Test
  void aBrokenFileChangesNothingAndARepairedOneCounts() throws IOException {
    final Path file = file("on");
    final Flags flags = flags(file, Duration.ZERO);
    assertThat(flags.isOn("new-prices", false)).isTrue();

    Files.writeString(file, "{ \"flags\": ");
    assertThat(flags.isOn("new-prices", false)).isTrue();
    Files.delete(file);
    assertThat(flags.isOn("new-prices", false)).isTrue();

    Files.writeString(file, content("off"));
    assertThat(flags.isOn("new-prices", true)).isFalse();
  }

  @Test
  void withoutAnAnswerTheSafeValueOfTheCodeCounts() throws IOException {
    final Flags withFile = flags(file("on"), Duration.ZERO);
    assertThat(withFile.isOn("misspelled", true)).isTrue();
    assertThat(withFile.isOn("misspelled", false)).isFalse();

    final Flags missing = flags(folder.resolve("none.json"), Duration.ZERO);
    assertThat(missing.isOn("new-prices", true)).isTrue();

    final Flags none = flags(null, Duration.ZERO);
    assertThat(none.isOn("new-prices", true)).isTrue();
    assertThat(none.isOn("new-prices", false)).isFalse();
  }

  @Test
  void aFlagTheFileDoesNotKnowIsOneWarning() throws IOException {
    final Flags flags = flags(file("on"), Duration.ZERO);

    try (LogLines log = LogLines.of(Flags.class)) {
      flags.isOn("misspelled", false);
      assertThat(log.takeNew())
          .containsExactly(
              new LogLines.Line(
                  LogLines.WARNING,
                  "Flag misspelled cannot be read (FLAG_NOT_FOUND), so it counts as false"));

      flags.isOn("misspelled", false);
      assertThat(log.takeNew()).isEmpty();
    }
  }

  @Test
  void aKnownFlagIsNoWarning() throws IOException {
    final Flags flags = flags(file("on"), Duration.ZERO);

    try (LogLines log = LogLines.of(Flags.class)) {
      assertThat(flags.isOn("new-prices", false)).isTrue();
      assertThat(log.takeNew()).isEmpty();
    }
  }

  private Path file(final String variant) throws IOException {
    return Files.writeString(folder.resolve("flags.json"), content(variant));
  }

  private static String content(final String variant) {
    return """
        { "flags": { "new-prices": {
          "state": "ENABLED", "variants": { "on": true, "off": false }, "defaultVariant": "%s" } } }
        """
        .formatted(variant);
  }

  private static Flags flags(final Path file, final Duration lookEvery) {
    return new Flags(
        new FlagsConfig() {
          @Override
          public Optional<Path> file() {
            return Optional.ofNullable(file);
          }

          @Override
          public Duration lookEvery() {
            return lookEvery;
          }
        });
  }
}
