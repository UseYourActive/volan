package com.volan.garage.bm.photo.control;

import static com.volan.garage.testing.Pictures.chunk;
import static com.volan.garage.testing.Pictures.joined;
import static com.volan.garage.testing.Pictures.jpegWith;
import static com.volan.garage.testing.Pictures.pixels;
import static com.volan.garage.testing.Pictures.pngWith;
import static com.volan.garage.testing.Pictures.segment;
import static com.volan.garage.testing.Pictures.text;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.BusinessException;
import com.volan.garage.bm.attachment.entity.FileKind;
import com.volan.garage.bm.photo.entity.PhotoErrorCode;
import com.volan.garage.testing.Pictures;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PictureCleaningBATest {

  private static final byte[] JPEG = Pictures.jpeg();
  private static final byte[] PNG = Pictures.png();

  /** Of a JPEG by hand, whose pixels hold a mark to begin again and a byte 0xFF. */
  private static final String SIZE = "ffc0000b080001000101011100";

  private static final String PIXELS = "ffda0008010100003f00" + "12ff0034ffd056";

  private static byte[] clean(final byte[] file) {
    return PictureCleaningBA.clean(file).content();
  }

  private static byte[] hex(final String bytes) {
    return HexFormat.of().parseHex(bytes);
  }

  private static void assertRefused(final byte[] file) {
    assertThatThrownBy(() -> PictureCleaningBA.clean(file))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.code()).isEqualTo(PhotoErrorCode.FILE_KIND_NOT_ALLOWED));
  }

  @Test
  void aPictureWithoutHiddenDataStaysAsItIs() {
    assertThat(PictureCleaningBA.clean(JPEG).kind()).isEqualTo(FileKind.JPEG);
    assertThat(PictureCleaningBA.clean(PNG).kind()).isEqualTo(FileKind.PNG);
    assertThat(clean(JPEG)).isEqualTo(JPEG);
    assertThat(clean(PNG)).isEqualTo(PNG);
  }

  @ParameterizedTest
  @ValueSource(
      ints = {
        0xE1, 0xE2, 0xE3, 0xE4, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9, 0xEA, 0xEB, 0xEC, 0xED, 0xEE, 0xEF,
        0xFE
      })
  void everySegmentOfAnotherProgramAndEveryCommentLeavesAJpeg(final int marker) {
    assertThat(clean(jpegWith(JPEG, segment(marker, "made-up secret")))).isEqualTo(JPEG);
  }

  @Test
  void theColourProfileOfAJpegStays() {
    final byte[] withProfile = jpegWith(JPEG, segment(0xE2, "ICC_PROFILE\0\1\1made-up colours"));

    assertThat(clean(withProfile)).isEqualTo(withProfile);
    // Only begins like one
    assertThat(clean(jpegWith(JPEG, segment(0xE2, "ICC_PROFILE")))).isEqualTo(JPEG);
  }

  @Test
  void aCommentBetweenThePartsOfAProgressiveJpegIsFound() {
    final byte[] file = Pictures.progressiveJpeg();
    final int secondPart = lastIndexOf(file, "ffda");
    final byte[] withComment =
        joined(
            Arrays.copyOf(file, secondPart),
            segment(0xFE, "made-up secret"),
            Arrays.copyOfRange(file, secondPart, file.length));

    assertThat(clean(withComment)).isEqualTo(file);
    assertThat(pixels(clean(withComment))).isEqualTo(pixels(file));
  }

  private static int lastIndexOf(final byte[] file, final String bytes) {
    return text(file).lastIndexOf(text(hex(bytes)));
  }

  @Test
  void thePixelsOfAJpegAreCopiedWithTheirMarks() {
    final byte[] file = hex("ffd8" + SIZE + PIXELS + "ffd9");

    assertThat(clean(file)).isEqualTo(file);
    // 0xFF may stand several times before a marker
    assertThat(clean(hex("ffd8ffff" + SIZE + PIXELS + "ffffffd9"))).isEqualTo(file);
  }

  @Test
  void whatFollowsTheEndIsLeftOut() {
    final byte[] film = "made-up film".getBytes(StandardCharsets.US_ASCII);

    assertThat(clean(joined(JPEG, film))).isEqualTo(JPEG);
    assertThat(clean(joined(JPEG, JPEG))).isEqualTo(JPEG);
    assertThat(clean(joined(PNG, film))).isEqualTo(PNG);
  }

  @ParameterizedTest
  @ValueSource(strings = {"eXIf", "tEXt", "zTXt", "iTXt", "tIME", "acTL", "caBX", "prVt"})
  void everyChunkThatIsNotNeededLeavesAPng(final String type) {
    assertThat(clean(pngWith(PNG, chunk(type, "made-up secret")))).isEqualTo(PNG);
  }

  @ParameterizedTest
  @ValueSource(strings = {"PLTE", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP"})
  void everyChunkThatIsNeededStaysInAPng(final String type) {
    final byte[] file = pngWith(PNG, chunk(type, "made-up"));

    assertThat(clean(file)).isEqualTo(file);
  }

  /** Each length from nothing to one byte less than the whole. */
  @Test
  void aPictureCutOffAnywhereIsRefused() {
    for (final byte[] file :
        List.of(
            jpegWith(JPEG, segment(0xE1, "Exif\0\0made-up")),
            Pictures.progressiveJpeg(),
            pngWith(PNG, chunk("tEXt", "made-up")))) {
      for (int length = 0; length < file.length; length++) {
        assertRefused(Arrays.copyOf(file, length));
      }
    }
  }

  @Test
  void aLengthThatPointsBehindTheEndIsRefused() {
    for (final String length : List.of("ffff", "0000", "0001")) {
      assertRefused(joined(hex("ffd8ffe1" + length), Arrays.copyOfRange(JPEG, 2, JPEG.length)));
    }
    for (final String length : List.of("7fffffff", "ffffffff", "80000000", "00100000")) {
      assertRefused(pngWith(PNG, hex(length + "74455874")));
    }
  }

  @Test
  void aFileWithoutAPictureInItIsRefused() {
    assertRefused(hex("ffd8ffd9"));
    assertRefused(hex("ffd8" + SIZE + "ffd9"));
    assertRefused(hex("ffd8" + PIXELS + "ffd9"));
    assertRefused(hex("ffd8" + SIZE + "ffda0008010100003f00" + "ffd9"));
    // No marker where one has to be, one without a length, and a second beginning
    assertRefused(hex("ffd8" + SIZE + "00" + PIXELS + "ffd9"));
    assertRefused(hex("ffd8ff01" + SIZE + PIXELS + "ffd9"));
    assertRefused(hex("ffd8ffd0" + SIZE + PIXELS + "ffd9"));
    assertRefused(hex("ffd8ffd8" + SIZE + PIXELS + "ffd9"));

    final byte[] signature = Arrays.copyOf(PNG, 8);
    final byte[] size = Arrays.copyOfRange(PNG, 8, 33);
    final byte[] end = chunk("IEND", "");
    assertRefused(joined(signature, size, end));
    assertRefused(joined(signature, size, chunk("IDAT", ""), end));
    assertRefused(joined(signature, chunk("IDAT", "made-up"), end));
    assertRefused(joined(signature, size, size, chunk("IDAT", "made-up"), end));
    assertRefused(joined(signature, size, chunk("IDAT", "made-up"), chunk("IEND", "secret")));
  }

  @Test
  void whatIsNoPictureIsRefused() {
    for (final String content : List.of("", "%PDF-1.7", "<html></html>", "GIF89a")) {
      assertRefused(content.getBytes(StandardCharsets.US_ASCII));
    }
  }

  /** Whatever is broken in it: a picture or a refusal, never a fault. Always the same changes. */
  @Test
  void aBrokenPictureIsNeverAFault() {
    final Random random = new Random(302);
    for (final byte[] file : List.of(JPEG, Pictures.progressiveJpeg(), PNG)) {
      for (int i = 0; i < 20_000; i++) {
        final byte[] broken = file.clone();
        for (int j = 0; j <= i % 4; j++) {
          broken[random.nextInt(broken.length)] = (byte) random.nextInt();
        }
        try {
          assertThat(clean(broken).length).isLessThanOrEqualTo(broken.length);
        } catch (final BusinessException e) {
          assertThat(e.code()).isEqualTo(PhotoErrorCode.FILE_KIND_NOT_ALLOWED);
        }
      }
    }
  }
}
