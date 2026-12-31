package com.volan.garage.testing;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathEqualTo;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathMatching;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import io.quarkus.test.common.QuarkusTestResourceLifecycleManager;
import java.util.Map;

/** Plays the catalog over HTTP, so the tests see what we really send. */
public class CatalogStandIn implements QuarkusTestResourceLifecycleManager {

  private static WireMockServer server;

  @Override
  public Map<String, String> start() {
    server =
        new WireMockServer(WireMockConfiguration.options().bindAddress("127.0.0.1").dynamicPort());
    server.start();
    return Map.of("CATALOG_URL", "http://127.0.0.1:" + server.port());
  }

  @Override
  public void stop() {
    server.stop();
  }

  /** To say how the next answers look, and to check what was asked. */
  public static WireMockServer server() {
    return server;
  }

  public static void behaveWell() {
    server.resetAll();
    server.stubFor(
        get(urlPathMatching("/catalog/v1/products/.*"))
            .atPriority(10)
            .willReturn(aResponse().withStatus(404)));
    sells("TEA-0001", 499);
    sells("POT-0001", 6900);
  }

  private static void sells(final String sku, final int cents) {
    server.stubFor(
        get(urlPathEqualTo("/catalog/v1/products/" + sku))
            .willReturn(okJson("{\"sku\":\"%s\",\"priceCents\":%d}".formatted(sku, cents))));
  }
}
