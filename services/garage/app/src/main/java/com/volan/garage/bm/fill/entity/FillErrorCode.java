package com.volan.garage.bm.fill.entity;

import com.volan.commons.error.ErrorCode;

public enum FillErrorCode implements ErrorCode {
  FILL_NOT_FOUND,
  FUEL_MISSING,
  IDEMPOTENCY_KEY_REUSED,
  ODOMETER_DOES_NOT_FIT
}
