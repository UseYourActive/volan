package com.volan.commons.error;

/** A stable name of an error. Clients and tests rely on it, so a name is never reused. */
public interface ErrorCode {

  String name();
}
