package com.volan.garage.bm.attachment.entity;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.Optional;

/** The kinds of files that are kept. The first bytes say which one it is, never a name. */
public enum FileKind {
  JPEG("image/jpeg", "jpg", HexFormat.of().parseHex("ffd8ff")),
  PNG("image/png", "png", HexFormat.of().parseHex("89504e470d0a1a0a")),
  PDF("application/pdf", "pdf", "%PDF-".getBytes(StandardCharsets.US_ASCII));

  private final String mediaType;
  private final String extension;
  private final byte[] begin;

  FileKind(final String mediaType, final String extension, final byte[] begin) {
    this.mediaType = mediaType;
    this.extension = extension;
    this.begin = begin;
  }

  public static Optional<FileKind> of(final byte[] content) {
    return Arrays.stream(values()).filter(kind -> kind.begins(content)).findFirst();
  }

  private boolean begins(final byte[] content) {
    return content.length >= begin.length
        && Arrays.equals(content, 0, begin.length, begin, 0, begin.length);
  }

  public String mediaType() {
    return mediaType;
  }

  /** Without a dot. */
  public String extension() {
    return extension;
  }
}
