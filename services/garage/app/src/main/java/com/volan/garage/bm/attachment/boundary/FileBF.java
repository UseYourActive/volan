package com.volan.garage.bm.attachment.boundary;

import com.volan.garage.bm.attachment.control.ContentPlacesBA;
import com.volan.garage.bm.attachment.control.FileReadingBA;
import jakarta.enterprise.context.ApplicationScoped;
import java.io.InputStream;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * For other features that keep files, such as the picture of a car. They share the few places with
 * the attachments, because all of them fill the same memory.
 */
@ApplicationScoped
public class FileBF {

  private final ContentPlacesBA places;
  private final FileReadingBA reading;

  public FileBF(final ContentPlacesBA places, final FileReadingBA reading) {
    this.places = places;
    this.reading = reading;
  }

  /**
   * Waits for a place, reads the file and keeps the place until the work with it has ended.
   *
   * @throws com.volan.commons.error.TooLargeException when it has more bytes
   */
  public <T> T receive(
      final InputStream body, final int mostBytes, final Function<byte[], T> work) {
    final Runnable giveBack = places.take();
    try {
      return work.apply(reading.read(body, mostBytes));
    } finally {
      giveBack.run();
    }
  }

  /** Waits for a place and reads a stored file, see {@link ContentPlacesBA#read}. */
  public <T> T read(final Supplier<T> stored, final Consumer<Runnable> whenAnswered) {
    return places.read(stored, whenAnswered);
  }
}
