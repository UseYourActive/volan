package com.volan.garage.bm.photo.control;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Takes out of a JPEG the comments and the segments APP1 to APP15, which hold EXIF, XMP and what
 * makers of cameras add, except a colour profile. A JPEG is a row of segments: 0xFF, a marker, a
 * length that counts itself, and data. Behind the segment SOS follow the pixels until the next
 * marker.
 */
final class JpegCleaningBA {

  private static final int PREFIX = 0xFF;
  private static final int START = 0xD8;
  private static final int END = 0xD9;
  private static final int START_OF_SCAN = 0xDA;
  private static final int COMMENT = 0xFE;
  private static final int APP1 = 0xE1;
  private static final int APP2 = 0xE2;
  private static final int APP15 = 0xEF;

  /** In the pixels 0xFF is followed by 0, or by one of the eight marks to begin again. */
  private static final int STUFFED = 0x00;

  private static final int FIRST_RESTART = 0xD0;
  private static final int LAST_RESTART = 0xD7;

  private static final byte[] PROFILE = "ICC_PROFILE\0".getBytes(StandardCharsets.US_ASCII);

  private final byte[] file;
  private final ByteArrayOutputStream kept;
  private int at;
  private boolean sized;
  private boolean drawn;

  private JpegCleaningBA(final byte[] file) {
    this.file = file;
    this.kept = new ByteArrayOutputStream(file.length);
  }

  /** What follows the end of the picture is left out too: phones add a film or a second one. */
  static byte[] clean(final byte[] file) {
    return new JpegCleaningBA(file).clean();
  }

  private byte[] clean() {
    write(START);
    at = 2;
    int marker = nextMarker();
    while (marker != END) {
      segment(marker);
      if (marker == START_OF_SCAN) {
        pixels();
      }
      marker = nextMarker();
    }
    if (!drawn) {
      throw PictureCleaningBA.refused();
    }
    write(END);
    return kept.toByteArray();
  }

  /** Before a marker 0xFF can stand several times. */
  private int nextMarker() {
    if (byteAt(at) != PREFIX) {
      throw PictureCleaningBA.refused();
    }
    while (byteAt(at) == PREFIX) {
      at++;
    }
    final int marker = byteAt(at);
    at++;
    return marker;
  }

  private void segment(final int marker) {
    if (marker < 0xC0 || marker >= FIRST_RESTART && marker <= START) {
      // Nothing between segments has such a marker, and these have no length
      throw PictureCleaningBA.refused();
    }
    final int length = byteAt(at) << 8 | byteAt(at + 1);
    if (length < 2 || length > file.length - at) {
      throw PictureCleaningBA.refused();
    }
    if (marker == START_OF_SCAN && !sized) {
      throw PictureCleaningBA.refused();
    }
    sized |= saysTheSize(marker);
    if (!isHidden(marker, length)) {
      write(marker);
      kept.write(file, at, length);
    }
    at += length;
  }

  private void pixels() {
    final int from = at;
    while (byteAt(at) != PREFIX || belongsToPixels(byteAt(at + 1))) {
      at++;
    }
    drawn |= at > from;
    kept.write(file, from, at - from);
  }

  private static boolean belongsToPixels(final int next) {
    return next == STUFFED || next >= FIRST_RESTART && next <= LAST_RESTART;
  }

  /** SOF0 to SOF15; three of these numbers mean something else. */
  private static boolean saysTheSize(final int marker) {
    return marker >= 0xC0 && marker <= 0xCF && marker != 0xC4 && marker != 0xC8 && marker != 0xCC;
  }

  private boolean isHidden(final int marker, final int length) {
    return marker == COMMENT
        || marker >= APP1 && marker <= APP15 && !(marker == APP2 && isProfile(at + 2, length - 2));
  }

  private boolean isProfile(final int from, final int length) {
    return length >= PROFILE.length
        && Arrays.equals(file, from, from + PROFILE.length, PROFILE, 0, PROFILE.length);
  }

  private void write(final int marker) {
    kept.write(PREFIX);
    kept.write(marker);
  }

  private int byteAt(final int index) {
    if (index >= file.length) {
      throw PictureCleaningBA.refused();
    }
    return Byte.toUnsignedInt(file[index]);
  }
}
