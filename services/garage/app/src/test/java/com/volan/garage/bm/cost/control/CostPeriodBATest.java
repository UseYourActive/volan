package com.volan.garage.bm.cost.control;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.cost.entity.CostPeriodDO;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CostPeriodBATest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_MAY_15 = Instant.parse("2026-05-15T20:59:59Z");

  private static CostPeriodDO at(final Instant now, final LocalDate from, final LocalDate to) {
    final CostsConfig config =
        new CostsConfig() {
          @Override
          public ZoneId timeZone() {
            return ZoneId.of("Europe/Sofia");
          }

          @Override
          public int mostYears() {
            return 50;
          }
        };
    return new CostPeriodBA(Clock.fixed(now, ZoneOffset.UTC), config).of(from, to);
  }

  @Test
  void withoutDaysItIsTheLastTwelveMonthsUpToTodayInBulgaria() {
    assertThat(at(LATE_ON_MAY_15, null, null))
        .isEqualTo(new CostPeriodDO(LocalDate.of(2025, 5, 16), LocalDate.of(2026, 5, 15)));
    assertThat(at(LATE_ON_MAY_15.plusSeconds(1), null, null))
        .isEqualTo(new CostPeriodDO(LocalDate.of(2025, 5, 17), LocalDate.of(2026, 5, 16)));
  }

  @ParameterizedTest
  @CsvSource({
    // Whole years and months stay whole, also around the end of February
    ", 2026-12-31, 2026-01-01, 2026-12-31",
    ", 2025-02-28, 2024-03-01, 2025-02-28",
    ", 2028-02-29, 2027-03-01, 2028-02-29",
    "2026-02-03, , 2026-02-03, 2026-05-15",
    "2026-05-15, , 2026-05-15, 2026-05-15",
    // The days themselves, also those to come: a paper can begin later
    "2027-01-01, 2027-02-01, 2027-01-01, 2027-02-01",
    "1900-01-01, 1900-01-01, 1900-01-01, 1900-01-01",
    "9999-12-31, 9999-12-31, 9999-12-31, 9999-12-31",
    // Fifty whole years
    "1976-05-16, 2026-05-15, 1976-05-16, 2026-05-15"
  })
  void whatIsMissingIsFilledIn(
      final LocalDate from, final LocalDate to, final LocalDate first, final LocalDate last) {
    assertThat(at(LATE_ON_MAY_15, from, to)).isEqualTo(new CostPeriodDO(first, last));
  }

  @ParameterizedTest
  @CsvSource({
    "2026-05-02, 2026-05-01, from",
    "2026-05-16, , from",
    "1976-05-15, 2026-05-15, from",
    "1899-12-31, 1900-01-01, from",
    "1899-12-31, , from",
    ", 1899-12-31, to"
  })
  void aTimeThatCannotBeIsRefused(final LocalDate from, final LocalDate to, final String field) {
    assertThatThrownBy(() -> at(LATE_ON_MAY_15, from, to))
        .isInstanceOfSatisfying(
            InvalidFieldException.class, e -> assertThat(e.field()).isEqualTo(field));
  }
}
