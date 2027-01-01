package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.TooLargeException;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.io.InputStream;

/** Reads a file that somebody sends, and never more of it than allowed. */
@ApplicationScoped
public class FileReadingBA {

  /** 10 MB. The contract and the route of the gateway name it too. */
  public static final int MOST_BYTES = 10 * 1024 * 1024;

  public byte[] read(final InputStream body) {
    final byte[] content;
    try {
      content = body.readNBytes(MOST_BYTES + 1);
    } catch (final IOException _) {
      // The caller went away or sent less than announced: no fault of ours.
      throw new InvalidFieldException("body", "did not arrive completely");
    }
    if (content.length > MOST_BYTES) {
      throw new TooLargeException("A file has at most " + MOST_BYTES + " bytes");
    }
    return content;
  }
}
