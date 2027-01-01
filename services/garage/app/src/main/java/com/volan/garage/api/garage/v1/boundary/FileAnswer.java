package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.attachment.entity.ContentDO;
import io.vertx.ext.web.RoutingContext;
import java.io.FilterInputStream;
import java.util.function.Consumer;

/**
 * A file on its way out. It knows what it is, so {@link FileAnswerFilter} can write the headers.
 */
final class FileAnswer extends FilterInputStream {

  private final ContentDO content;

  FileAnswer(final ContentDO content) {
    super(content.bytes());
    this.content = content;
  }

  /**
   * Runs the work once the answer is over. Vert.x never calls a handler that comes after the
   * connection was closed, so look afterwards.
   */
  static Consumer<Runnable> whenAnswered(final RoutingContext context) {
    return work -> {
      context.addEndHandler(_ -> work.run());
      if (context.response().closed()) {
        work.run();
      }
    };
  }

  ContentDO content() {
    return content;
  }
}
