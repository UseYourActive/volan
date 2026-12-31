package com.volan.garage.bm.expense.entity;

import com.volan.commons.error.ErrorCode;

public enum ExpenseErrorCode implements ErrorCode {
  EXPENSE_NOT_FOUND,
  IDEMPOTENCY_KEY_REUSED
}
