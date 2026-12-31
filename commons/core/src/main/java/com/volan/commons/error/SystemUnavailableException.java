package com.volan.commons.error;

/** Another system gave no usable answer. Nobody knows whether it did the work. */
public class SystemUnavailableException extends RuntimeException {

  private final String system;

  public SystemUnavailableException(final String system, final Throwable cause) {
    super("No usable answer from " + system, cause);
    this.system = system;
  }

  public String system() {
    return system;
  }
}
