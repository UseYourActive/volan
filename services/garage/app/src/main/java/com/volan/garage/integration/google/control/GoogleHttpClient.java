package com.volan.garage.integration.google.control;

import jakarta.enterprise.context.ApplicationScoped;
import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/** One call, which ends after 5 seconds also when the answer comes in small pieces. */
@ApplicationScoped
public class GoogleHttpClient {

  private static final Duration CONNECT = Duration.ofSeconds(2);
  private static final Duration ANSWER = Duration.ofSeconds(5);

  private final HttpClient http = HttpClient.newBuilder().connectTimeout(CONNECT).build();

  /**
   * @throws IOException when there is no answer
   */
  public HttpResponse<String> send(final HttpRequest request) throws IOException {
    final CompletableFuture<HttpResponse<String>> answer =
        http.sendAsync(request, HttpResponse.BodyHandlers.ofString());
    try {
      return answer.get(ANSWER.toMillis(), TimeUnit.MILLISECONDS);
    } catch (final ExecutionException e) {
      throw new IOException(e.getCause().getClass().getSimpleName());
    } catch (final TimeoutException _) {
      answer.cancel(true);
      throw new IOException("no answer within " + ANSWER.toSeconds() + " s");
    } catch (final InterruptedException _) {
      answer.cancel(true);
      Thread.currentThread().interrupt();
      throw new IOException("interrupted");
    }
  }
}
