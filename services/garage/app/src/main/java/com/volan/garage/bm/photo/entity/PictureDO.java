package com.volan.garage.bm.photo.entity;

import com.volan.garage.bm.attachment.entity.FileKind;
import java.util.Arrays;

/** A picture without hidden data. Two are equal when their kind and their bytes are. */
public record PictureDO(FileKind kind, byte[] content) {

  @Override
  public boolean equals(final Object other) {
    return other instanceof PictureDO(final FileKind otherKind, final byte[] otherContent)
        && kind == otherKind
        && Arrays.equals(content, otherContent);
  }

  @Override
  public int hashCode() {
    return 31 * kind.hashCode() + Arrays.hashCode(content);
  }

  /** Says how large the content is and never shows it, because this text can get into the log. */
  @Override
  public String toString() {
    return "PictureDO[kind=" + kind + ", " + content.length + " bytes]";
  }
}
