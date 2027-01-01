package com.volan.garage.bm.cost.boundary;

import com.volan.garage.bm.cost.control.CostCalculationBA;
import com.volan.garage.bm.cost.control.CostPartsBA;
import com.volan.garage.bm.cost.control.CostPeriodBA;
import com.volan.garage.bm.cost.entity.CostPeriodDO;
import com.volan.garage.bm.cost.entity.CostsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.UUID;

/** What a car costs. Nothing of it is stored: papers, fills and expenses have the prices. */
@ApplicationScoped
public class CostBF {

  private final CostPeriodBA periods;
  private final CostPartsBA parts;
  private final CostCalculationBA calculation;

  public CostBF(
      final CostPeriodBA periods, final CostPartsBA parts, final CostCalculationBA calculation) {
    this.periods = periods;
    this.parts = parts;
    this.calculation = calculation;
  }

  /**
   * @param from null for the 12 months that end with the last day
   * @param to null for today
   */
  public CostsDO get(
      final UUID carId, final String personId, final LocalDate from, final LocalDate to) {
    final CostPeriodDO period = periods.of(from, to);
    return calculation.calculate(period, parts.find(carId, personId, period));
  }
}
