package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.paper.entity.VignetteSort;
import java.time.LocalDate;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class VignettePriceBATest {

  @ParameterizedTest
  @CsvSource({
    "WEEKEND, 2025-04-30, ",
    "WEEK,    2025-04-30, ",
    "MONTH,   2025-04-30, ",
    "QUARTER, 2025-04-30, ",
    "YEAR,    2025-04-30, ",
    "WEEKEND, 2025-05-01, 511",
    "WEEK,    2025-05-01, 767",
    "MONTH,   2025-05-01, 1534",
    "QUARTER, 2025-05-01, 2761",
    "YEAR,    2025-05-01, 4960",
    "DAY,     2026-02-02, ",
    "DAY,     2026-02-03, 409",
    "DAY,     2026-07-31, 409",
    "WEEKEND, 2026-07-31, 511",
    "WEEK,    2026-07-31, 767",
    "MONTH,   2026-07-31, 1534",
    "QUARTER, 2026-07-31, 2761",
    "YEAR,    2026-07-31, 4960",
    "DAY,     2026-08-01, 530",
    "WEEKEND, 2026-08-01, 660",
    "WEEK,    2026-08-01, 1000",
    "MONTH,   2026-08-01, 1990",
    "QUARTER, 2026-08-01, 3590",
    "YEAR,    2026-08-01, 6450"
  })
  void eachPriceHoldsFromItsDayUntilTheNextOne(
      final VignetteSort sort, final LocalDate day, final Integer cents) {
    assertThat(new VignettePriceBA().centsOn(day, sort)).isEqualTo(cents);
  }
}
