package com.volan.garage.bm.cost.entity;

import java.util.List;

/**
 * What a car cost in a time.
 *
 * @param byKind only kinds above 0, the largest first
 * @param byMonth every month of the time, the oldest first
 * @param kilometres null with fewer than two different readings, like centsPer100Km
 */
public record CostsDO(
    CostPeriodDO period,
    long totalCents,
    List<CostOfKindDO> byKind,
    List<CostOfMonthDO> byMonth,
    Integer kilometres,
    Long centsPer100Km) {

  public CostsDO {
    byKind = List.copyOf(byKind);
    byMonth = List.copyOf(byMonth);
  }
}
