package com.volan.garage.bm.photo.control;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Set;

/**
 * Keeps of a PNG only the chunks that are needed to draw it. A chunk is its length, its type, the
 * data and a checksum; kept ones are copied as they are.
 */
final class PngCleaningBA {

  private static final int SIGNATURE = 8;
  private static final int TYPE = 4;
  private static final int AROUND_DATA = 12;
  private static final Set<String> NEEDED =
      Set.of("IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP");

  private PngCleaningBA() {}

  /** What follows the end of the picture is left out too. */
  static byte[] clean(final byte[] file) {
    final ByteBuffer in = ByteBuffer.wrap(file);
    final ByteArrayOutputStream kept = new ByteArrayOutputStream(file.length);
    kept.write(file, 0, SIGNATURE);
    int at = SIGNATURE;
    boolean drawn = false;
    while (file.length - at >= AROUND_DATA) {
      final int length = in.getInt(at);
      if (length < 0 || length > file.length - at - AROUND_DATA) {
        throw PictureCleaningBA.refused();
      }
      final String type = new String(file, at + TYPE, TYPE, StandardCharsets.ISO_8859_1);
      if ("IHDR".equals(type) != (at == SIGNATURE)) {
        // It is the first one, and there is only one
        throw PictureCleaningBA.refused();
      }
      if (NEEDED.contains(type)) {
        kept.write(file, at, length + AROUND_DATA);
      }
      drawn |= "IDAT".equals(type) && length > 0;
      if ("IEND".equals(type)) {
        if (!drawn || length > 0) {
          throw PictureCleaningBA.refused();
        }
        return kept.toByteArray();
      }
      at += length + AROUND_DATA;
    }
    throw PictureCleaningBA.refused();
  }
}
