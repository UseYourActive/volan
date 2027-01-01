package com.volan.garage.bm.attachment.control;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.InvalidFieldException;
import com.volan.commons.error.SystemUnavailableException;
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
  void whoLeavesBeforeThereIsAPlaceTakesNone() {
    for (int i = 0; i < 3; i++) {
      assertThatThrownBy(() -> places.takeUntil(Runnable::run))
          .isInstanceOf(InvalidFieldException.class);
    }

    places.take();
    assertThatCode(places::take).doesNotThrowAnyException();
  }

  @Test
  void whoGetsNoPlaceGivesNoneBack() {
    places.take();
    places.take();
    final AtomicReference<Runnable> giveBack = new AtomicReference<>();
    assertThatThrownBy(() -> places.takeUntil(giveBack::set))
        .isInstanceOf(SystemUnavailableException.class);

    giveBack.get().run();

    assertThatThrownBy(places::take).isInstanceOf(SystemUnavailableException.class);
  }
}
