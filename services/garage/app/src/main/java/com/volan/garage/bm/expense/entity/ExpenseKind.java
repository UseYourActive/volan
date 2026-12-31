package com.volan.garage.bm.expense.entity;

import java.util.Arrays;
import java.util.List;

public enum ExpenseKind {
  MAINTENANCE(true),
  REPAIR(true),
  TYRES(true),
  PARKING(false),
  TOLL(false),
  WASH(false),
  FINE(false),
  OTHER(false);

  private final boolean serviceHistory;

  ExpenseKind(final boolean serviceHistory) {
    this.serviceHistory = serviceHistory;
  }

  /** The kinds that say what was done to the car. */
  public static List<ExpenseKind> ofServiceHistory() {
    return Arrays.stream(values()).filter(kind -> kind.serviceHistory).toList();
  }
}
