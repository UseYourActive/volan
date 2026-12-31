package com.volan.garage.bm.cost.entity;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.stream.Stream;

/** From one day to another, both included. */
public record CostPeriodDO(LocalDate from, LocalDate to) {

  /** Every month that has a day of it, the oldest first. */
  public List<YearMonth> months() {
    final YearMonth last = YearMonth.from(to);
    return Stream.iterate(
            YearMonth.from(from), month -> !month.isAfter(last), month -> month.plusMonths(1))
        .toList();
  }
}
