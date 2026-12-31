package com.volan.garage.bm.cost.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.cost.entity.CostPeriodDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.LocalDate;

/** For which time somebody asks. */
@ApplicationScoped
public class CostPeriodBA {

  private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);

  /** A year with more digits would not fit the form of a day in the contract. */
  private static final LocalDate LATEST = LocalDate.of(9999, 12, 31);

  private static final int MONTHS_WHEN_NOBODY_SAYS = 12;

  private final Clock clock;
  private final CostsConfig config;

  public CostPeriodBA(final Clock clock, final CostsConfig config) {
    this.clock = clock;
    this.config = config;
  }

  /**
   * @param from null for the 12 months that end with the last day
   * @param to null for today
   */
  public CostPeriodDO of(final LocalDate from, final LocalDate to) {
    checkCalendar("from", from);
    checkCalendar("to", to);
    final LocalDate last =
        to == null ? LocalDate.ofInstant(clock.instant(), config.timeZone()) : to;
    final LocalDate first = from == null ? monthsUpTo(last) : from;
    if (first.isAfter(last)) {
      throw new InvalidFieldException("from", "must not be after to");
    }
    if (!last.isBefore(first.plusYears(config.mostYears()))) {
      throw new InvalidFieldException(
          "from", "must be at most " + config.mostYears() + " years before to");
    }
    return new CostPeriodDO(first, last);
  }

  /** From the day after, so the last day of a month leads to the first one of another. */
  private static LocalDate monthsUpTo(final LocalDate last) {
    return last.plusDays(1).minusMonths(MONTHS_WHEN_NOBODY_SAYS);
  }

  private static void checkCalendar(final String field, final LocalDate day) {
    if (day != null && (day.isBefore(EARLIEST) || day.isAfter(LATEST))) {
      throw new InvalidFieldException(field, "must be from " + EARLIEST + " to " + LATEST);
    }
  }
}
