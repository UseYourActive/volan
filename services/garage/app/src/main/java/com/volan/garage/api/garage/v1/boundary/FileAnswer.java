package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.attachment.entity.ContentDO;
import java.io.FilterInputStream;

/**
 * A file on its way out. It knows what it is, so {@link FileAnswerFilter} can write the headers.
 */
final class FileAnswer extends FilterInputStream {

  private final ContentDO content;

  FileAnswer(final ContentDO content) {
    super(content.bytes());
    this.content = content;
  }

  ContentDO content() {
    return content;
  }
}
