package com.volan.commons.error;

/** A rule said no. The caller can do something about it, and nobody has to be woken up. */
public class BusinessException extends RuntimeException {

  private final ErrorCode code;

  public BusinessException(final ErrorCode code, final String message) {
    super(message);
    this.code = code;
  }

  public ErrorCode code() {
    return code;
  }
}
