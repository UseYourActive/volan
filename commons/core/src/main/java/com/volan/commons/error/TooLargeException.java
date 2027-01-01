package com.volan.commons.error;

/** The body has more bytes than allowed. */
public class TooLargeException extends BusinessException {

  private enum Code implements ErrorCode {
    TOO_LARGE
  }

  public TooLargeException(final String message) {
    super(Code.TOO_LARGE, message);
  }
}
