package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.SystemUnavailableException;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Consumer;

/**
 * Lets only a few files into the memory at the same time. The JVM ends itself when its memory runs
 * out, and that would end the requests of everybody.
 */
@ApplicationScoped
public class ContentPlacesBA {

  private enum Place {
    WAITED_FOR,
    TAKEN,
    GIVEN_BACK
  }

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
    final AtomicReference<Runnable> giveBack = new AtomicReference<>();
    takeUntil(giveBack::set);
    return giveBack.get();
  }

  /**
   * Waits for a place for somebody who can leave meanwhile.
   *
   * @param whenOver gets what gives the place back, before the waiting begins: whoever leaves while
   *     waiting would otherwise keep a place for good. Doing it again changes nothing
   */
  public void takeUntil(final Consumer<Runnable> whenOver) {
    final AtomicReference<Place> place = new AtomicReference<>(Place.WAITED_FOR);
    whenOver.accept(
        () -> {
          if (place.getAndSet(Place.GIVEN_BACK) == Place.TAKEN) {
            free.release();
          }
        });
    waitForOne();
    if (!place.compareAndSet(Place.WAITED_FOR, Place.TAKEN)) {
      free.release();
      // As with a body that breaks off: no fault of ours, and nobody is there to read it.
      throw new InvalidFieldException("connection", "ended before the file was there");
    }
  }

  private void waitForOne() {
    try {
      if (!free.tryAcquire(config.waitAtMost().toMillis(), TimeUnit.MILLISECONDS)) {
        throw noPlace(null);
      }
    } catch (final InterruptedException e) {
      Thread.currentThread().interrupt();
      throw noPlace(e);
    }
  }

  private static SystemUnavailableException noPlace(final InterruptedException cause) {
    return new SystemUnavailableException("the places for files, all are taken", cause);
  }
}
