package com.volan.garage.bm.share.entity;

import com.volan.commons.error.ErrorCode;

public enum ShareErrorCode implements ErrorCode {
  ALREADY_SHARED,
  CAR_IS_YOURS,
  IDEMPOTENCY_KEY_REUSED,
  SHARE_CODE_NOT_FOUND,
  SHARE_NOT_FOUND,
  TOO_MANY_SHARES
}
