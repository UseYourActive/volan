package com.volan.garage.bm.paper.entity;

import com.volan.commons.error.ErrorCode;

public enum PaperErrorCode implements ErrorCode {
  FAILED_INSPECTION_ENDS_THE_SAME_DAY,
  IDEMPOTENCY_KEY_REUSED,
  PAPER_ENDS_BEFORE_IT_BEGINS,
  PAPER_KIND_IS_FIXED,
  PAPER_NOT_FOUND,
  PAYMENT_NOT_FOUND,
  PAYMENT_OUTSIDE_THE_PAPER
}
