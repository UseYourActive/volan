package com.volan.garage.bm.attachment.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.SystemUnavailableException;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * Lets only a few files into the memory at the same time. The JVM ends itself when its memory runs
 * out, and that would end the requests of everybody.
 */
@ApplicationScoped
public class ContentPlacesBA {

  /** How far a file is on its way out. */
  private enum Step {
    WAITING,
    READING,
    SENDING,
    OVER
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
    waitForOne();
    final AtomicBoolean taken = new AtomicBoolean(true);
    return () -> {
      if (taken.getAndSet(false)) {
        free.release();
      }
    };
  }

  /**
   * Waits for a place and reads a file for somebody who can leave at any moment. The place is free
   * again when the answer is over and the reading has ended, whichever is later: what is still
   * being read fills the memory also when nobody wants it any more.
   *
   * @param whenAnswered gets what has to run once the answer is over. It gets it before the waiting
   *     begins, so that nobody who leaves meanwhile keeps a place for good
   */
  public <T> T read(final Supplier<T> reading, final Consumer<Runnable> whenAnswered) {
    final AtomicReference<Step> step = new AtomicReference<>(Step.WAITING);
    whenAnswered.accept(
        () -> {
          if (step.getAndSet(Step.OVER) == Step.SENDING) {
            free.release();
          }
        });
    waitForOne();
    goOn(step, Step.WAITING, Step.READING);
    final T read;
    try {
      read = reading.get();
    } catch (final RuntimeException | Error e) {
      // The answer is then the refusal or the fault, and nothing of the file is left.
      step.set(Step.OVER);
      free.release();
      throw e;
    }
    goOn(step, Step.READING, Step.SENDING);
    return read;
  }

  /** Whoever has left gets nothing more, and the place goes to the next one. */
  private void goOn(final AtomicReference<Step> step, final Step from, final Step to) {
    if (!step.compareAndSet(from, to)) {
      free.release();
      // As with a body that breaks off: no fault of ours, and nobody is there to read it.
      throw new InvalidFieldException("connection", "ended before the file was sent");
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
