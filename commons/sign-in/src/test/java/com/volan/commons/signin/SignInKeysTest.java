package com.volan.commons.signin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.volan.commons.test.TestIdentity;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.jose4j.http.Response;
import org.jose4j.http.SimpleResponse;
import org.jose4j.jwk.JsonWebKey;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SignInKeysTest {

  private static final int CALLS = 10;

  private final AtomicLong nanos = new AtomicLong();
  private final AtomicInteger fetches = new AtomicInteger();
  private final SignInKeys keys = new SignInKeys("http://sign-in/keys", nanos::get);
  private volatile boolean away = true;
  private String keySet;

  @BeforeEach
  void publish() throws IOException {
    final TestIdentity identity = new TestIdentity();
    keySet = Files.readString(Path.of(URI.create(identity.start().get("TOKEN_KEYS_URL"))));
    identity.stop();
    keys.setSimpleHttpGet(_ -> answer());
  }

  private SimpleResponse answer() throws IOException {
    fetches.incrementAndGet();
    if (away) {
      throw new IOException("away");
    }
    return new Response(200, "OK", Map.of(), keySet);
  }

  @Test
  void aFailureCountsForFiveSecondsAndNotLonger() throws Exception {
    assertThatThrownBy(keys::getJsonWebKeys).hasRootCauseMessage("away");
    away = false;

    nanos.set(Duration.ofSeconds(5).toNanos() - 1);
    assertThatThrownBy(keys::getJsonWebKeys)
        .isInstanceOf(IOException.class)
        .hasRootCauseMessage("away");
    assertThat(fetches).hasValue(1);

    nanos.set(Duration.ofSeconds(5).toNanos());
    assertThat(keys.getJsonWebKeys()).hasSize(1);
    assertThat(fetches).hasValue(2);
  }

  @Test
  void keysThatAreThereAreNotFetchedAgain() throws Exception {
    away = false;
    for (int i = 0; i < CALLS; i++) {
      assertThat(keys.getJsonWebKeys()).hasSize(1);
    }
    assertThat(fetches).hasValue(1);
  }

  @Test
  void manyCallsAtTheSameMomentShareOneFailedFetch() throws Exception {
    final CountDownLatch othersMayFinish = new CountDownLatch(1);
    keys.setSimpleHttpGet(
        _ -> {
          fetches.incrementAndGet();
          waitFor(othersMayFinish);
          throw new IOException("away");
        });
    try (var callers = Executors.newVirtualThreadPerTaskExecutor()) {
      final CountDownLatch started = new CountDownLatch(CALLS);
      final List<Future<List<JsonWebKey>>> answers = new ArrayList<>();
      for (int i = 0; i < CALLS; i++) {
        answers.add(
            callers.submit(
                () -> {
                  started.countDown();
                  return keys.getJsonWebKeys();
                }));
      }
      waitFor(started);
      othersMayFinish.countDown();

      for (final Future<?> answer : answers) {
        assertThatThrownBy(() -> answer.get(10, TimeUnit.SECONDS))
            .isInstanceOf(ExecutionException.class)
            .hasRootCauseMessage("away");
      }
    }
    assertThat(fetches).hasValue(1);
  }

  private static void waitFor(final CountDownLatch latch) {
    try {
      assertThat(latch.await(10, TimeUnit.SECONDS)).isTrue();
    } catch (final InterruptedException e) {
      throw new IllegalStateException(e);
    }
  }
}
