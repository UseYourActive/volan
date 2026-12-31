package com.volan.garage.integration.catalog.boundary;

import com.volan.commons.error.SystemUnavailableException;
import com.volan.garage.integration.catalog.control.CatalogClient;
import io.smallrye.faulttolerance.api.ExponentialBackoff;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.ProcessingException;
import jakarta.ws.rs.WebApplicationException;
import java.util.Optional;
import org.eclipse.microprofile.faulttolerance.Bulkhead;
import org.eclipse.microprofile.faulttolerance.CircuitBreaker;
import org.eclipse.microprofile.faulttolerance.Fallback;
import org.eclipse.microprofile.faulttolerance.Retry;
import org.eclipse.microprofile.faulttolerance.exceptions.BulkheadException;
import org.eclipse.microprofile.faulttolerance.exceptions.CircuitBreakerOpenException;
import org.eclipse.microprofile.rest.client.inject.RestClient;

/**
 * The door to the catalog.
 *
 * <pre>
 * answer                    becomes              repeated  counts for the breaker
 * 404                       no price             no        no
 * other 4xx, 5xx, timeout   SystemUnavailable    yes       yes
 * breaker open, too many    SystemUnavailable    no        no
 * </pre>
 */
@ApplicationScoped
public class CatalogGateway {

  private static final String SYSTEM = "catalog";
  private static final int NOT_FOUND = 404;

  private final CatalogClient client;

  public CatalogGateway(@RestClient final CatalogClient client) {
    this.client = client;
  }

  /** Reading is safe to repeat. The time limits are settings of the client. */
  @Retry(maxRetries = 2, delay = 100, jitter = 100, retryOn = SystemUnavailableException.class)
  @ExponentialBackoff
  @CircuitBreaker(
      requestVolumeThreshold = 10,
      delay = 10_000,
      failOn = SystemUnavailableException.class)
  @Bulkhead(20)
  @Fallback(
      fallbackMethod = "notAsked",
      applyOn = {CircuitBreakerOpenException.class, BulkheadException.class})
  public Optional<Long> findPriceCents(final String sku) {
    try {
      return Optional.of(client.getProduct(sku).getPriceCents());
    } catch (final WebApplicationException e) {
      if (e.getResponse().getStatus() == NOT_FOUND) {
        return Optional.empty();
      }
      throw new SystemUnavailableException(SYSTEM, e);
    } catch (final ProcessingException e) {
      throw new SystemUnavailableException(SYSTEM, e);
    }
  }

  Optional<Long> notAsked(final String sku, final RuntimeException reason) {
    throw new SystemUnavailableException(SYSTEM, reason);
  }
}
