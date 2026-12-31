package com.volan.commons.signin;

import java.io.IOException;
import org.jose4j.http.Get;
import org.jose4j.http.SimpleResponse;
import org.jose4j.jwk.JsonWebKeySet;
import org.jose4j.lang.JoseException;

/**
 * Fetches a key set without waiting long for a sign-in that is silent: 1 second to connect, 2
 * seconds each time no data comes, and no repetition. The library would try for 80 seconds, and
 * somebody waits for the answer. The whole answer has no limit, so one in small pieces can take
 * longer.
 */
class QuickGet extends Get {

  private static final int CONNECT_MILLIS = 1000;
  private static final int READ_MILLIS = 2000;

  QuickGet() {
    setConnectTimeout(CONNECT_MILLIS);
    setReadTimeout(READ_MILLIS);
    setRetries(0);
  }

  @Override
  public SimpleResponse get(final String location) throws IOException {
    final SimpleResponse response = super.get(location);
    if (!hasKeys(response.getBody())) {
      throw new IOException("There is no key in the answer of " + location);
    }
    return response;
  }

  /** The library would keep a set without a key for an hour, and refuse every token meanwhile. */
  private static boolean hasKeys(final String body) throws IOException {
    try {
      return !new JsonWebKeySet(body).getJsonWebKeys().isEmpty();
    } catch (final JoseException | RuntimeException e) {
      // The library casts what it reads, so JSON of another form is a ClassCastException.
      throw new IOException("The answer is no key set", e);
    }
  }
}
