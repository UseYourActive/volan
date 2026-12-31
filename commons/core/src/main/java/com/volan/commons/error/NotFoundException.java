package com.volan.commons.error;

/** It does not exist, or the caller may not know that it does. */
public class NotFoundException extends BusinessException {

  public NotFoundException(final ErrorCode code, final String message) {
    super(code, message);
  }
}
