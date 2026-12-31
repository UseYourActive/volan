package com.volan.garage.bm.car.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.time.Year;

/**
 * The latest year a car can have: a car of the next year is sold in this one. The earliest year
 * never moves, so the contract checks it.
 */
@ApplicationScoped
public class CarYearBA {

  private final Clock clock;

  public CarYearBA(final Clock clock) {
    this.clock = clock;
  }

  public void check(final CarDetailsDO details) {
    final int latest = Year.now(clock).getValue() + 1;
    if (details.year() != null && details.year() > latest) {
      throw new InvalidFieldException("year", "must be less than or equal to " + latest);
    }
  }
}
