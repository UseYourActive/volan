package com.volan.garage.bm.car.entity;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

class CarDetailsDOTest {

  @ParameterizedTest
  @CsvSource({
    "TEST 001, TEST 001",
    "'  test 001 ', TEST 001",
    "тест 001, ТЕСТ 001",
    // Not longer than it was typed: the column has room for twelve
    "ßßßßßßßßßßßß, ßßßßßßßßßßßß"
  })
  void aPlateHasNoSpacesAtItsEndsAndCapitals(final String typed, final String kept) {
    assertThat(withTexts(typed).plate()).isEqualTo(kept);
  }

  @Test
  void makeAndModelLoseOnlyTheSpacesAtTheirEnds() {
    assertThat(withTexts("  Alfa  romeo ").make()).isEqualTo("Alfa  romeo");
    assertThat(withTexts("  Alfa  romeo ").model()).isEqualTo("Alfa  romeo");
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "   "})
  void nothingTypedIsEmpty(final String typed) {
    assertThat(withTexts(typed))
        .isEqualTo(new CarDetailsDO("Family car", null, null, null, null, null, null, null));
  }

  private static CarDetailsDO withTexts(final String typed) {
    return new CarDetailsDO("Family car", typed, typed, typed, typed, typed, null, null);
  }
}
