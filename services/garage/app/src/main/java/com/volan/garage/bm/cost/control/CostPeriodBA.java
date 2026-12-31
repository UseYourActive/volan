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
    checkNotTooEarly("from", from);
    checkNotTooEarly("to", to);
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

  private static void checkNotTooEarly(final String field, final LocalDate day) {
    if (day != null && day.isBefore(EARLIEST)) {
      throw new InvalidFieldException(field, "must not be before " + EARLIEST);
    }
  }
}
