package com.volan.garage.bm.fill.control;

import com.volan.commons.error.InvalidFieldException;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.LocalDate;

/** The days a fill can have. In UTC a fill right after midnight would be one of tomorrow. */
@ApplicationScoped
public class FillDayBA {

  private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);

  private final Clock clock;
  private final FillsConfig config;

  public FillDayBA(final Clock clock, final FillsConfig config) {
    this.clock = clock;
    this.config = config;
  }

  public void check(final LocalDate filledOn) {
    final LocalDate today = LocalDate.ofInstant(clock.instant(), config.timeZone());
    if (filledOn.isAfter(today)) {
      throw new InvalidFieldException("filledOn", "must not be in the future");
    }
    if (filledOn.isBefore(EARLIEST)) {
      throw new InvalidFieldException("filledOn", "must not be before " + EARLIEST);
    }
  }
}
