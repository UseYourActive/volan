package com.volan.garage.bm.car.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class CarRequestDOTest {

  @ParameterizedTest
  @CsvSource({
    "TEST 001, TEST 001",
    "'  test 001 ', TEST 001",
    "тест 001, ТЕСТ 001",
    // Not longer than it was typed: the column has room for twelve
    "ßßßßßßßßßßßß, ßßßßßßßßßßßß"
  })
  void aPlateHasNoSpacesAtItsEndsAndCapitals(final String typed, final String kept) {
    assertThat(request("Family car", typed).plate()).isEqualTo(kept);
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "   "})
  void nothingTypedIsNoPlate(final String typed) {
    assertThat(request("Family car", typed).plate()).isNull();
  }

  @Test
  void theSameContentIsTheSameCar() {
    final CarBE car = car("TEST 001");

    assertThat(request("Family car", " test 001").asksFor(car)).isTrue();
    assertThat(request("Old van", "TEST 001").asksFor(car)).isFalse();
    assertThat(request("Family car", "TEST 002").asksFor(car)).isFalse();
    assertThat(request("Family car", null).asksFor(car)).isFalse();
    assertThat(request("Family car", "").asksFor(car(null))).isTrue();
  }

  private static CarRequestDO request(final String name, final String plate) {
    return new CarRequestDO("anna", "click-0001", name, plate);
  }

  private static CarBE car(final String plate) {
    return new CarBE(UUID.randomUUID(), "anna", "Family car", plate, Instant.EPOCH);
  }
}
