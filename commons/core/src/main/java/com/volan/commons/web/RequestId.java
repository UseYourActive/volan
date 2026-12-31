package com.volan.commons.web;

import java.util.UUID;
import java.util.regex.Pattern;
import org.jboss.logging.MDC;

/** One number for everything that happens because of one request, also in other services. */
public final class RequestId {

  public static final String HEADER = "X-Request-Id";

  private static final String LOG_FIELD = "requestId";

  /** The number of a caller reaches our log, so it may not carry line breaks or be endless. */
  private static final Pattern SAFE = Pattern.compile("[A-Za-z0-9._-]{8,64}");

  private RequestId() {}

  /** Null outside of a request or message. */
  public static String current() {
    return (String) MDC.get(LOG_FIELD);
  }

  /** Takes over the number of the caller when it is safe, otherwise makes a new one. */
  public static String start(final String fromCaller) {
    final String id =
        fromCaller != null && SAFE.matcher(fromCaller).matches()
            ? fromCaller
            : UUID.randomUUID().toString();
    MDC.put(LOG_FIELD, id);
    return id;
  }

  public static void end() {
    MDC.remove(LOG_FIELD);
  }
}
