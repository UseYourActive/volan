package com.volan.commons.error;

/** The request was fine a moment ago, or will be later, but not in the present state. */
public class ConflictException extends BusinessException {

  public ConflictException(final ErrorCode code, final String message) {
    super(code, message);
  }
}
