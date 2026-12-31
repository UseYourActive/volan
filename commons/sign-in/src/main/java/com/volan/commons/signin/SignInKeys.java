package com.volan.commons.signin;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.LongSupplier;
import org.jose4j.jwk.HttpsJwks;
import org.jose4j.jwk.JsonWebKey;
import org.jose4j.lang.JoseException;

/**
 * The keys of the sign-in. They are kept as long as the library says; what is added is the memory
 * of a failure. Without it every waiting call would try again, one after the other.
 */
class SignInKeys extends HttpsJwks {

  static final Duration FAILURE_COUNTS = Duration.ofSeconds(5);

  private final ReentrantLock oneAtATime = new ReentrantLock();
  private final LongSupplier nanos;
  private Exception failure;
  private long failedAt;

  /**
   * @param nanos a clock that never goes back, such as {@link System#nanoTime()}
   */
  SignInKeys(final String location, final LongSupplier nanos) {
    super(location);
    this.nanos = nanos;
  }

  /** One call fetches; those that waited for it, and those that follow, share what came of it. */
  @Override
  public List<JsonWebKey> getJsonWebKeys() throws IOException {
    oneAtATime.lock();
    try {
      if (failure != null && nanos.getAsLong() - failedAt < FAILURE_COUNTS.toNanos()) {
        throw noKeys();
      }
      return fetchIfNeeded();
    } finally {
      oneAtATime.unlock();
    }
  }

  private List<JsonWebKey> fetchIfNeeded() throws IOException {
    try {
      final List<JsonWebKey> keys = super.getJsonWebKeys();
      failure = null;
      return keys;
    } catch (final IOException | JoseException e) {
      failure = e;
      failedAt = nanos.getAsLong();
      throw noKeys();
    }
  }

  private IOException noKeys() {
    return new IOException("The keys of the sign-in cannot be fetched", failure);
  }
}
