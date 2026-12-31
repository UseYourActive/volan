package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.SystemUnavailableException;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Lets only a few files into the memory at the same time. The JVM ends itself when its memory runs
 * out, and that would end the requests of everybody.
 */
@ApplicationScoped
public class ContentPlacesBA {

  private final AttachmentsConfig config;
  private final Semaphore free;

  public ContentPlacesBA(final AttachmentsConfig config) {
    this.config = config;
    this.free = new Semaphore(config.atOnce(), true);
  }

  /**
   * Waits for a place.
   *
   * @return gives the place back; doing it again changes nothing
   */
  public Runnable take() {
    try {
      if (!free.tryAcquire(config.waitAtMost().toMillis(), TimeUnit.MILLISECONDS)) {
        throw noPlace(null);
      }
    } catch (final InterruptedException e) {
      Thread.currentThread().interrupt();
      throw noPlace(e);
    }
    final AtomicBoolean taken = new AtomicBoolean(true);
    return () -> {
      if (taken.getAndSet(false)) {
        free.release();
      }
    };
  }

  private static SystemUnavailableException noPlace(final InterruptedException cause) {
    return new SystemUnavailableException("the places for files, all are taken", cause);
  }
}
