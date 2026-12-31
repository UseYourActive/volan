package com.volan.garage.load;

import static io.gatling.javaapi.core.CoreDsl.StringBody;
import static io.gatling.javaapi.core.CoreDsl.constantUsersPerSec;
import static io.gatling.javaapi.core.CoreDsl.global;
import static io.gatling.javaapi.core.CoreDsl.jsonPath;
import static io.gatling.javaapi.core.CoreDsl.rampUsersPerSec;
import static io.gatling.javaapi.core.CoreDsl.scenario;
import static io.gatling.javaapi.http.HttpDsl.http;
import static io.gatling.javaapi.http.HttpDsl.status;

import com.volan.testdata.NewOrder;
import com.volan.testdata.TestData;
import io.gatling.javaapi.core.ScenarioBuilder;
import io.gatling.javaapi.core.Simulation;
import io.gatling.javaapi.http.HttpProtocolBuilder;
import java.time.Duration;
import java.util.UUID;
import java.util.stream.Collectors;

/** The target is docs/quality/0001. TEST_TOKEN holds the token of a customer. */
public class OrderLoadTest extends Simulation {

  private static final int USERS_PER_SECOND = Integer.getInteger("usersPerSecond", 25);
  private static final int SECONDS = Integer.getInteger("seconds", 60);

  /** Real orders have different sizes, and different products are not all in the cache. */
  private static final TestData DATA = TestData.of(1);

  private final HttpProtocolBuilder service =
      http.baseUrl(System.getProperty("baseUrl", "http://127.0.0.1:8080"))
          .authorizationHeader("Bearer " + System.getenv("TEST_TOKEN"));

  private final ScenarioBuilder customers =
      scenario("place an order and look at it")
          .exec(session -> session.set("key", UUID.randomUUID().toString()).set("items", items()))
          .exec(
              http("place")
                  .post("/orders/v1/orders")
                  .header("Idempotency-Key", "#{key}")
                  .body(StringBody("{\"items\":[#{items}]}"))
                  .asJson()
                  .check(status().is(201), jsonPath("$.orderId").saveAs("orderId")))
          .exec(http("look").get("/orders/v1/orders/#{orderId}").check(status().is(200)));

  private static synchronized String items() {
    return DATA.order().items().stream()
        .map(
            (final NewOrder.Item i) ->
                "{\"sku\":\"%s\",\"quantity\":%d}".formatted(i.sku(), i.quantity()))
        .collect(Collectors.joining(","));
  }

  {
    setUp(
            customers.injectOpen(
                rampUsersPerSec(1).to(USERS_PER_SECOND).during(Duration.ofSeconds(10)),
                constantUsersPerSec(USERS_PER_SECOND).during(Duration.ofSeconds(SECONDS))))
        .protocols(service)
        .assertions(
            global().failedRequests().count().is(0L),
            global().responseTime().percentile(95.0).lt(200));
  }
}
