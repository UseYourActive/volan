package com.volan.garage.bm.attachment.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HexFormat;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class FileKindTest {

  @ParameterizedTest
  @CsvSource({
    "ffd8ff, JPEG",
    "ffd8ffe000104a464946, JPEG",
    "89504e470d0a1a0a, PNG",
    "89504e470d0a1a0a0000, PNG",
    "255044462d, PDF",
    "255044462d312e37, PDF"
  })
  void theFirstBytesSayTheKind(final String hex, final FileKind kind) {
    assertThat(FileKind.of(HexFormat.of().parseHex(hex))).contains(kind);
  }

  /** Nothing, one byte less, one byte before, the end of lines changed, HTML, GIF. */
  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "ffd8",
        "89504e470d0a1a",
        "25504446",
        "00ffd8ff",
        "20255044462d",
        "89504e470a1a0a00",
        "3c68746d6c3e",
        "474946383961"
      })
  void everythingElseIsNoKind(final String hex) {
    assertThat(FileKind.of(HexFormat.of().parseHex(hex))).isEmpty();
  }
}
