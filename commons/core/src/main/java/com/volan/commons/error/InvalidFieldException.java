package com.volan.commons.error;

/**
 * A field breaks the contract in a way that the generated checks cannot see, for example a limit
 * that moves with the time. It is answered like every other wrong field.
 */
public class InvalidFieldException extends BusinessException {

  private enum Code implements ErrorCode {
    INVALID_REQUEST
  }

  private final String field;

  /**
   * @param field as the contract names it
   * @param message what is allowed; never the refused value, because it can be personal
   */
  public InvalidFieldException(final String field, final String message) {
    super(Code.INVALID_REQUEST, message);
    this.field = field;
  }

  public String field() {
    return field;
  }
}
