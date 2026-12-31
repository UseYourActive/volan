package com.volan.garage.bm.expense.entity;

import java.util.List;

/**
 * One page of the list.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record ExpensePageDO(List<ExpenseBE> expenses, ExpensePlaceDO nextAfter) {

  public ExpensePageDO {
    expenses = List.copyOf(expenses);
  }
}
