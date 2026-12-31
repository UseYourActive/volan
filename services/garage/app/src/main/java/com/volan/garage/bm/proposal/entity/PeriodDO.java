package com.volan.garage.bm.proposal.entity;

import java.time.LocalDate;

/** From one day to another, both included. */
public record PeriodDO(LocalDate from, LocalDate until) {

  /**
   * Ends on the day before the same day of the later month; when that month has no such day, on its
   * last one.
   */
  public static PeriodDO ofMonths(final LocalDate from, final int months) {
    final LocalDate later = from.plusMonths(months);
    final boolean hasTheDay = later.getDayOfMonth() == from.getDayOfMonth();
    return new PeriodDO(from, hasTheDay ? later.minusDays(1) : later);
  }
}
