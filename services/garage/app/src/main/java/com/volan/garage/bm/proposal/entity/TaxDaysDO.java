package com.volan.garage.bm.proposal.entity;

import java.time.LocalDate;
import java.time.MonthDay;
import java.util.List;

/**
 * Until when the tax of a year is paid.
 *
 * @param holdsFrom the first day of the first year with them
 * @param parts the last day of each equal part, the earliest first
 * @param discountUntil who pays the whole year until then pays less
 */
public record TaxDaysDO(
    LocalDate holdsFrom, List<MonthDay> parts, MonthDay discountUntil, int discountPercent) {

  public TaxDaysDO {
    parts = List.copyOf(parts);
  }
}
