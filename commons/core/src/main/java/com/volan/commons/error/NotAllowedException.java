package com.volan.commons.error;

/**
 * The caller may know of it, but may not do this with it. What they may not know of is a {@link
 * NotFoundException}.
 */
public class NotAllowedException extends BusinessException {

  public NotAllowedException(final ErrorCode code, final String message) {
    super(code, message);
  }
}
