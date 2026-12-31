package com.volan.garage.bm.fill.entity;

import com.volan.garage.bm.car.entity.Fuel;
import java.time.LocalDate;

/**
 * Everything the owner says about a fill and may change.
 *
 * @param fuel null in a wish that leaves it to the car, never in a fill that is kept
 * @param amountMilli thousandths of a litre, a kilogram or a kWh; the fuel decides which
 * @param missedBefore a fill of this fuel before this one was not noted
 */
public record FillDetailsDO(
    LocalDate filledOn,
    int odometerKm,
    Fuel fuel,
    int amountMilli,
    int totalCents,
    boolean full,
    boolean missedBefore) {

  /** What was left out comes from the car. */
  public FillDetailsDO withFuelIfMissing(final Fuel ofTheCar) {
    return fuel != null
        ? this
        : new FillDetailsDO(
            filledOn, odometerKm, ofTheCar, amountMilli, totalCents, full, missedBefore);
  }
}
