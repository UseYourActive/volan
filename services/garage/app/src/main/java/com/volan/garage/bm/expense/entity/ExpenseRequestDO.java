package com.volan.garage.bm.expense.entity;

import java.util.UUID;

/** The wish to add an expense. */
public record ExpenseRequestDO(
    UUID carId, String ownerId, String idempotencyKey, ExpenseDetailsDO details) {

  /** The same content, so a repeated click and not another expense with a reused key. */
  public boolean asksFor(final ExpenseBE expense) {
    return details.equals(expense.details());
  }
}
