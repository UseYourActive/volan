package com.volan.garage.bm.proposal.control;

import com.volan.garage.bm.paper.entity.VignetteSort;
import com.volan.garage.bm.proposal.entity.PeriodDO;
import com.volan.garage.bm.proposal.entity.ProposalDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;

/** For how long a vignette is good, and what it costs. */
@ApplicationScoped
public class VignetteProposalBA {

  private static final int DAYS_AFTER_THE_FIRST_OF_A_WEEK = 6;
  private static final int MONTHS_OF_A_QUARTER = 3;
  private static final int MONTHS_OF_A_YEAR = 12;

  private final VignettePriceBA prices;

  public VignetteProposalBA(final VignettePriceBA prices) {
    this.prices = prices;
  }

  /**
   * @param startsAt only for one day; null is midnight
   */
  public ProposalDO propose(
      final LocalDate from, final VignetteSort sort, final LocalTime startsAt) {
    final PeriodDO period =
        switch (sort) {
          case DAY -> twentyFourHours(from, startsAt);
          case WEEKEND -> weekend(from);
          case WEEK -> new PeriodDO(from, from.plusDays(DAYS_AFTER_THE_FIRST_OF_A_WEEK));
          case MONTH -> PeriodDO.ofMonths(from, 1);
          case QUARTER -> PeriodDO.ofMonths(from, MONTHS_OF_A_QUARTER);
          case YEAR -> PeriodDO.ofMonths(from, MONTHS_OF_A_YEAR);
        };
    return ProposalDO.of(period).withPrice(prices.centsOn(period.from(), sort));
  }

  private static PeriodDO twentyFourHours(final LocalDate from, final LocalTime startsAt) {
    final boolean fromMidnight = startsAt == null || startsAt.equals(LocalTime.MIDNIGHT);
    return new PeriodDO(from, fromMidnight ? from : from.plusDays(1));
  }

  /** Who asks on a Saturday or Sunday wants the weekend that is there, not the next one. */
  private static PeriodDO weekend(final LocalDate from) {
    final boolean isThere = from.getDayOfWeek().compareTo(DayOfWeek.FRIDAY) >= 0;
    final LocalDate first = isThere ? from : from.with(TemporalAdjusters.next(DayOfWeek.FRIDAY));
    return new PeriodDO(first, first.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY)));
  }
}
