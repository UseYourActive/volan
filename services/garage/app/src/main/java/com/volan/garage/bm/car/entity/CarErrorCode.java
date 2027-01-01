package com.volan.garage.bm.car.entity;

import com.volan.commons.error.ErrorCode;

public enum CarErrorCode implements ErrorCode {
  CAR_ARCHIVED,
  CAR_NOT_FOUND,
  IDEMPOTENCY_KEY_REUSED,
  MAKE_NOT_IN_LIST,
  MODEL_NOT_OF_MAKE
}
