package com.volan.garage.bm.attachment.control;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.SystemUnavailableException;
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
}
