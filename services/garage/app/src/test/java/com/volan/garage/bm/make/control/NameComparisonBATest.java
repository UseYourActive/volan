package com.volan.garage.bm.make.control;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class NameComparisonBATest {

  @ParameterizedTest
  @CsvSource({
    "Škoda, skoda",
    "Citroën, CITROEN",
    "Mercedes Benz, Mercedes-Benz",
    "MercedesBenz, Mercedes–Benz",
    "АУДИ, ауди",
    "' 3\u00a0Series ', 3-series"
  })
  void capitalsMarksSpacesAndHyphensDoNotCount(final String one, final String other) {
    assertThat(NameComparisonBA.same(one, other)).isTrue();
  }

  @ParameterizedTest
  @CsvSource({"A3, A4", "C-HR, C-HR+", "Лада, Lada", "1.3, 13"})
  void everythingElseCounts(final String one, final String other) {
    assertThat(NameComparisonBA.same(one, other)).isFalse();
  }
}
