package com.volan.garage.integration.google.exceptions;

import com.volan.garage.integration.google.entity.GoogleAnswerDO;

/** We got no token, so nothing was sent. It has no cause, whose text could hold what we sent. */
public class GoogleCallException extends RuntimeException {

  private final transient GoogleAnswerDO answer;

  public GoogleCallException(final GoogleAnswerDO answer) {
    super(answer.detail());
    this.answer = answer;
  }

  public GoogleAnswerDO answer() {
    return answer;
  }
}
