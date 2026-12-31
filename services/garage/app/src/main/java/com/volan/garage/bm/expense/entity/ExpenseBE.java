package com.volan.garage.bm.expense.entity;

import java.util.UUID;

/**
 * An expense of a car.
 *
 * @param position grows with every expense that is added
 */
public record ExpenseBE(UUID id, long position, ExpenseDetailsDO details) {

  public ExpensePlaceDO place() {
    return new ExpensePlaceDO(details.spentOn(), position);
  }
}
