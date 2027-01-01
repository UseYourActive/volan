package com.volan.garage.bm.attachment.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.SystemUnavailableException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class ContentPlacesBATest {

  private final ContentPlacesBA places = new ContentPlacesBA(new TestConfig(2));

  @Test
  void whenAllPlacesAreTakenNobodyElseGetsOneUntilOneIsGivenBack() {
    final Runnable giveBack = places.take();
    places.take();
    assertThatThrownBy(places::take).isInstanceOf(SystemUnavailableException.class);

    giveBack.run();

    assertThatCode(places::take).doesNotThrowAnyException();
  }

  @Test
  void aPlaceGivenBackTwiceIsOnePlace() {
    final Runnable giveBack = places.take();
    places.take();
    giveBack.run();
    giveBack.run();
    places.take();

    assertThatThrownBy(places::take).isInstanceOf(SystemUnavailableException.class);
  }

  @Test
  void aFileKeepsItsPlaceUntilTheAnswerIsOver() {
    final AtomicReference<Runnable> over = new AtomicReference<>();
    assertThat(places.read(() -> "file", over::set)).isEqualTo("file");
    places.take();
    assertThatThrownBy(places::take).isInstanceOf(SystemUnavailableException.class);

    over.get().run();
    over.get().run();

    exactlyFree(1);
  }

  @Test
  void whoLeavesWhileWaitingTakesNoPlaceAndNothingIsRead() {
    final AtomicBoolean read = new AtomicBoolean();

    assertThatThrownBy(() -> places.read(() -> read.getAndSet(true), Runnable::run))
        .isInstanceOf(InvalidFieldException.class);

    assertThat(read).isFalse();
    exactlyFree(2);
  }

  /** Otherwise the next file would come into the memory beside the one that is still being read. */
  @Test
  void whoLeavesWhileTheFileIsReadKeepsThePlaceUntilItIsRead() {
    final AtomicReference<Runnable> over = new AtomicReference<>();
    places.take();

    assertThatThrownBy(
            () ->
                places.read(
                    () -> {
                      over.get().run();
                      assertThatThrownBy(places::take)
                          .isInstanceOf(SystemUnavailableException.class);
                      return "file";
                    },
                    over::set))
        .isInstanceOf(InvalidFieldException.class);

    exactlyFree(1);
  }

  @Test
  void aFaultWhileReadingGivesThePlaceBackOnce() {
    final AtomicReference<Runnable> over = new AtomicReference<>();
    assertThatThrownBy(
            () ->
                places.read(
                    () -> {
                      throw new IllegalStateException("made up");
                    },
                    over::set))
        .isInstanceOf(IllegalStateException.class);
    over.get().run();

    exactlyFree(2);
  }

  @Test
  void whoGetsNoPlaceGivesNoneBack() {
    places.take();
    places.take();
    final AtomicReference<Runnable> over = new AtomicReference<>();
    assertThatThrownBy(() -> places.read(() -> "file", over::set))
        .isInstanceOf(SystemUnavailableException.class);
    over.get().run();

    exactlyFree(0);
  }

  private void exactlyFree(final int howMany) {
    for (int i = 0; i < howMany; i++) {
      assertThatCode(places::take).doesNotThrowAnyException();
    }
    assertThatThrownBy(places::take).isInstanceOf(SystemUnavailableException.class);
  }
}
