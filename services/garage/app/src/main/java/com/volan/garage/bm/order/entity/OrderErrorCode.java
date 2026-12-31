package com.volan.garage.bm.order.entity;

import com.volan.commons.error.ErrorCode;

public enum OrderErrorCode implements ErrorCode {
  ORDER_NOT_FOUND,
  ORDER_STATE_CONFLICT,
  ORDER_TOO_LARGE,
  CANCELLATION_SWITCHED_OFF,
  IDEMPOTENCY_KEY_REUSED,
  UNKNOWN_PRODUCT
}
