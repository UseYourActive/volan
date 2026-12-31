package com.volan.garage.bm.expense.control;

import com.volan.commons.error.InvalidFieldException;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.LocalDate;

/** The days an expense can have. In UTC one from right after midnight would be one of tomorrow. */
@ApplicationScoped
public class ExpenseDayBA {

  private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);

  private final Clock clock;
  private final ExpensesConfig config;

  public ExpenseDayBA(final Clock clock, final ExpensesConfig config) {
    this.clock = clock;
    this.config = config;
  }

  public void check(final LocalDate spentOn) {
    final LocalDate today = LocalDate.ofInstant(clock.instant(), config.timeZone());
    if (spentOn.isAfter(today)) {
      throw new InvalidFieldException("spentOn", "must not be in the future");
    }
    if (spentOn.isBefore(EARLIEST)) {
      throw new InvalidFieldException("spentOn", "must not be before " + EARLIEST);
    }
  }
}
