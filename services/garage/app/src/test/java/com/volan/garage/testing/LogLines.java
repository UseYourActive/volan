package com.volan.garage.testing;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.jboss.logmanager.ExtLogRecord;
import org.jboss.logmanager.Level;

/** Everything the service logs until it is closed, with the whole text of each fault. */
public final class LogLines extends Handler implements AutoCloseable {

  private final List<String> lines = new CopyOnWriteArrayList<>();
  private final List<String> errors = new CopyOnWriteArrayList<>();

  public LogLines() {
    Logger.getLogger("").addHandler(this);
  }

  public String text() {
    return String.join("\n", lines);
  }

  /** Only what was logged at ERROR, without the texts of the faults. */
  public List<String> errors() {
    return List.copyOf(errors);
  }

  @Override
  public void publish(final LogRecord line) {
    final StringWriter text = new StringWriter();
    text.append(ExtLogRecord.wrap(line).getFormattedMessage());
    if (line.getThrown() != null) {
      line.getThrown().printStackTrace(new PrintWriter(text, true));
    }
    lines.add(text.toString());
    if (line.getLevel().intValue() >= Level.ERROR.intValue()) {
      errors.add(ExtLogRecord.wrap(line).getFormattedMessage());
    }
  }

  @Override
  public void flush() {
    // Nothing waits
  }

  @Override
  public void close() {
    Logger.getLogger("").removeHandler(this);
  }
}
