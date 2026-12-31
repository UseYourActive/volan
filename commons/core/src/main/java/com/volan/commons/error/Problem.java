package com.volan.commons.error;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** The one form of every error answer (RFC 9457), with a stable code and the request number. */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record Problem(
    String title, int status, String code, String detail, String requestId, List<Field> errors) {

  public static final String MEDIA_TYPE = "application/problem+json";

  /** What is wrong with one field of the request. */
  public record Field(String field, String message) {}
}
