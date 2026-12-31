package com.volan.garage.bm.proposal.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import java.time.LocalDate;
import java.time.LocalTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class VignetteProposalBATest {

  private final VignetteProposalBA vignettes = new VignetteProposalBA(new VignettePriceBA());

  @ParameterizedTest
  @CsvSource({
    // From a Wednesday
    "WEEK,    2027-03-10, 2027-03-10, 2027-03-16",
    "MONTH,   2027-03-10, 2027-03-10, 2027-04-09",
    "QUARTER, 2027-03-10, 2027-03-10, 2027-06-09",
    "YEAR,    2027-03-10, 2027-03-10, 2028-03-09",
    // The later month has no such day
    "MONTH,   2027-01-31, 2027-01-31, 2027-02-28",
    "MONTH,   2028-01-30, 2028-01-30, 2028-02-29",
    "QUARTER, 2027-11-30, 2027-11-30, 2028-02-29",
    "YEAR,    2028-02-29, 2028-02-29, 2029-02-28",
    // The later month is longer
    "MONTH,   2027-02-28, 2027-02-28, 2027-03-27",
    "YEAR,    2027-03-01, 2027-03-01, 2028-02-29",
    // Each day of one week, Monday first
    "WEEKEND, 2027-03-08, 2027-03-12, 2027-03-14",
    "WEEKEND, 2027-03-10, 2027-03-12, 2027-03-14",
    "WEEKEND, 2027-03-11, 2027-03-12, 2027-03-14",
    "WEEKEND, 2027-03-12, 2027-03-12, 2027-03-14",
    "WEEKEND, 2027-03-13, 2027-03-13, 2027-03-14",
    "WEEKEND, 2027-03-14, 2027-03-14, 2027-03-14",
    "WEEKEND, 2027-03-15, 2027-03-19, 2027-03-21"
  })
  void itIsGoodForAsLongAsItsSortSays(
      final VignetteSort sort, final LocalDate from, final LocalDate first, final LocalDate last) {
    assertThat(vignettes.propose(from, sort, null).period()).isEqualTo(new PeriodDO(first, last));
  }

  @ParameterizedTest
  @CsvSource({"14:00, 2027-03-11", "00:01, 2027-03-11", "00:00, 2027-03-10", ", 2027-03-10"})
  void oneDayIsTwentyFourHoursAndEndsOnTheNextDayUnlessItBeginsAtMidnight(
      final LocalTime startsAt, final LocalDate last) {
    final LocalDate from = LocalDate.of(2027, 3, 10);

    assertThat(vignettes.propose(from, VignetteSort.DAY, startsAt).period())
        .isEqualTo(new PeriodDO(from, last));
  }

  /** The Friday has a price and the Wednesday on which somebody asks has none. */
  @Test
  void thePriceIsTheOneOfTheFirstDayAndNotOfTheDayAsked() {
    final LocalDate wednesday = LocalDate.of(2025, 4, 30);

    final ProposalDO weekend = vignettes.propose(wednesday, VignetteSort.WEEKEND, null);

    assertThat(weekend.priceCents()).isEqualTo(511);
    assertThat(vignettes.propose(wednesday, VignetteSort.WEEK, null).priceCents()).isNull();
  }

  @Test
  void itHasNoPartsAndNoDiscount() {
    final ProposalDO week = vignettes.propose(LocalDate.of(2027, 3, 10), VignetteSort.WEEK, null);

    assertThat(week.payments()).isEmpty();
    assertThat(week.discountUntil()).isNull();
    assertThat(week.discountPercent()).isNull();
  }
}
