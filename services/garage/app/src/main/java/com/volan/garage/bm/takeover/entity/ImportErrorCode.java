package com.volan.garage.bm.takeover.entity;

import com.volan.commons.error.ErrorCode;

public enum ImportErrorCode implements ErrorCode {
  IDEMPOTENCY_KEY_REUSED,
  IMPORT_CHECK_OUTDATED
}
