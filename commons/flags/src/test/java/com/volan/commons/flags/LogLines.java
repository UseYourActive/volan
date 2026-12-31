package com.volan.commons.flags;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;

/**
 * Collects what one class logs, until it is closed.
 *
 * <p>The mutation test runs without the log manager of JBoss, the build with it. The same warning
 * is WARNING in one and WARN in the other, so a line has the number of its level.
 */
final class LogLines extends Handler implements AutoCloseable {

  static final int INFO = 800;
  static final int WARNING = 900;
  static final int ERROR = 1000;

  record Line(int level, String text) {}

  private final List<Line> lines = new CopyOnWriteArrayList<>();
  private final Logger logger;

  private LogLines(final Logger logger) {
    this.logger = logger;
  }

  static LogLines of(final Class<?> source) {
    final LogLines log = new LogLines(Logger.getLogger(source.getName()));
    log.logger.addHandler(log);
    return log;
  }

  /** The lines since the last call. */
  List<Line> takeNew() {
    final List<Line> taken = List.copyOf(lines);
    lines.clear();
    return taken;
  }

  @Override
  public void publish(final LogRecord line) {
    // With the log manager of JBoss the text still has its placeholders, without it they are
    // filled.
    final Object[] values = line.getParameters();
    final String text = line.getMessage();
    lines.add(new Line(line.getLevel().intValue(), values == null ? text : text.formatted(values)));
  }

  @Override
  public void flush() {}

  @Override
  public void close() {
    logger.removeHandler(this);
  }
}
