package com.volan.garage.api.order.v1.boundary;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.getRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathMatching;
import static com.volan.garage.testing.OrderSteps.ORDERS;
import static com.volan.garage.testing.OrderSteps.cancel;
import static com.volan.garage.testing.OrderSteps.customer;
import static com.volan.garage.testing.OrderSteps.place;
import static com.volan.garage.testing.OrderSteps.placedOrder;
import static com.volan.garage.testing.OrderSteps.support;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CatalogStandIn;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(CatalogStandIn.class)
class OrderResourceTest {

  private static final String CATALOG = "/catalog/v1/products/.*";

  private static final Path FLAGS = Path.of("target/flags.json");

  @Inject Database database;

  @BeforeEach
  void startFresh() throws IOException {
    database.clean();
    CatalogStandIn.behaveWell();
    Files.deleteIfExists(FLAGS);
  }

  @Test
  void aPlacedOrderHasThePricesOfTheCatalog() {
    final String orderId =
        place("anna", "click-0001", "TEA-0001", 3)
            .statusCode(201)
            .body("status", is("PLACED"))
            .body("customerId", is("anna"))
            .body("totalCents", is(1497))
            .body("items.unitPriceCents", contains(499))
            .extract()
            .path("orderId");

    assertThat(database.events(orderId)).containsExactly("OrderPlaced");
  }

  @Test
  void theAnswerNamesTheAddressOfTheOrder() {
    final var answer = place("anna", "click-0001", "TEA-0001", 1).statusCode(201);
    final String orderId = answer.extract().path("orderId");

    answer.header("Location", endsWith(ORDERS + "/" + orderId));
  }

  @Test
  void aRepeatedClickReturnsTheSameOrder() {
    final String first = placedOrder("anna", "click-0001");
    final String second = placedOrder("anna", "click-0001");

    assertThat(second).isEqualTo(first);
    assertThat(database.events(first)).containsExactly("OrderPlaced");
  }

  @Test
  void tenClicksAtTheSameMomentAreOneOrder() {
    final List<CompletableFuture<String>> clicks =
        IntStream.range(0, 10)
            .mapToObj(_ -> CompletableFuture.supplyAsync(() -> placedOrder("anna", "click-0001")))
            .toList();

    assertThat(clicks.stream().map(CompletableFuture::join).distinct()).hasSize(1);
    assertThat(database.count("t_order")).isEqualTo(1);
    assertThat(database.count("t_outbox")).isEqualTo(1);
  }

  @Test
  void aKeyUsedForOtherItemsIsAConflict() {
    placedOrder("anna", "click-0001");

    place("anna", "click-0001", "TEA-0001", 2)
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));
  }

  @Test
  void theSameKeyOfAnotherCustomerIsAnotherOrder() {
    assertThat(placedOrder("boris", "click-0001")).isNotEqualTo(placedOrder("anna", "click-0001"));
  }

  @Test
  void aProductTheCatalogDoesNotKnowIsRefused() {
    place("anna", "click-0001", "XXX-0001", 1).statusCode(422).body("code", is("UNKNOWN_PRODUCT"));

    assertThat(database.count("t_order")).isZero();
  }

  @Test
  void anOrderAboveTheLimitIsRefused() {
    // 14 pots cost 96600 and 15 cost 103500, the limit of the tests is 100000
    place("anna", "click-0001", "POT-0001", 14).statusCode(201);
    place("anna", "click-0002", "POT-0001", 15).statusCode(422).body("code", is("ORDER_TOO_LARGE"));
  }

  @Test
  void aBrokenRequestNamesEveryWrongField() {
    customer("anna")
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .body("{\"items\":[{\"sku\":\"tea\",\"quantity\":0}]}")
        .post(ORDERS)
        .then()
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", containsInAnyOrder("sku", "quantity"));
  }

  @Test
  void anUnreadableBodyIsTheFaultOfTheCaller() {
    customer("anna")
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .body("{\"items\":")
        .post(ORDERS)
        .then()
        .statusCode(400);
  }

  @Test
  void aShortProblemOfTheCatalogIsNotNoticed() {
    // GIVEN the first answer is an error and the next one is good
    CatalogStandIn.server()
        .stubFor(
            get(urlPathMatching(CATALOG))
                .atPriority(1)
                .inScenario("hiccup")
                .whenScenarioStateIs("Started")
                .willReturn(aResponse().withStatus(500))
                .willSetStateTo("healthy"));

    place("anna", "click-0001", "TEA-0001", 1).statusCode(201);
  }

  @Test
  void theRequestNumberGoesOnToTheCatalog() {
    customer("anna")
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .header("X-Request-Id", "complaint-4711")
        .body("{\"items\":[{\"sku\":\"TEA-0001\",\"quantity\":1}]}")
        .post(ORDERS)
        .then()
        .statusCode(201)
        .header("X-Request-Id", is("complaint-4711"));

    CatalogStandIn.server()
        .verify(
            getRequestedFor(urlPathMatching(CATALOG))
                .withHeader("X-Request-Id", equalTo("complaint-4711")));
  }

  @Test
  void aCancelledOrderTellsTheOthersOnce() {
    final String orderId = placedOrder("anna", "click-0001");

    cancel(customer("anna"), orderId).statusCode(200).body("status", is("CANCELLED"));
    cancel(customer("anna"), orderId).statusCode(200).body("status", is("CANCELLED"));

    assertThat(database.events(orderId)).containsExactly("OrderPlaced", "OrderCancelled");
  }

  @Test
  void cancellingCanBeSwitchedOffAndOnWhileTheServiceRuns() throws IOException {
    final String orderId = placedOrder("anna", "click-0001");

    switchCancellation("off");
    cancel(customer("anna"), orderId).statusCode(409).body("code", is("CANCELLATION_SWITCHED_OFF"));

    switchCancellation("on");
    cancel(customer("anna"), orderId).statusCode(200).body("status", is("CANCELLED"));
  }

  private static void switchCancellation(final String variant) throws IOException {
    Files.writeString(
        FLAGS,
        """
        { "flags": { "order-cancellation": {
          "state": "ENABLED", "variants": { "on": true, "off": false }, "defaultVariant": "%s" } } }
        """
            .formatted(variant));
  }

  @Test
  void aForeignOrderLooksLikeNoOrder() {
    final String orderId = placedOrder("anna", "click-0001");

    customer("boris")
        .get(ORDERS + "/" + orderId)
        .then()
        .statusCode(404)
        .body("code", is("ORDER_NOT_FOUND"));
    cancel(customer("boris"), orderId).statusCode(404);
    support("olga").get(ORDERS + "/" + orderId).then().statusCode(200);
  }

  @Test
  void theListComesInPagesNewestFirst() {
    final String first = placedOrder("anna", "click-0001");
    final String second = placedOrder("anna", "click-0002");
    final String third = placedOrder("anna", "click-0003");
    placedOrder("boris", "click-0001");

    final Number next =
        customer("anna")
            .get(ORDERS + "?size=2")
            .then()
            .statusCode(200)
            .body("orders.orderId", contains(third, second))
            .extract()
            .path("nextAfter");

    customer("anna")
        .get(ORDERS + "?size=2&after=" + next)
        .then()
        .body("orders.orderId", contains(first))
        .body("$", not(hasKey("nextAfter")));
  }

  @Test
  void nobodyAsksForAMillionRows() {
    customer("anna").get(ORDERS + "?size=100").then().statusCode(200);
    customer("anna").get(ORDERS + "?size=101").then().statusCode(400);
  }

  @Test
  void everyEndpointIsClosedWithoutAToken() {
    final String order = ORDERS + "/" + UUID.randomUUID();

    given().get(ORDERS).then().statusCode(401);
    given().get(order).then().statusCode(401);
    given().post(order + "/cancellation").then().statusCode(401);
    given()
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .body("{\"items\":[{\"sku\":\"TEA-0001\",\"quantity\":1}]}")
        .post(ORDERS)
        .then()
        .statusCode(401);
  }

  @Test
  void aTokenForAnotherSystemOrWithAnotherRoleIsNotEnough() {
    given()
        .auth()
        .oauth2(TestIdentity.tokenFor("other-shop", "anna", "customer"))
        .get(ORDERS)
        .then()
        .statusCode(401);
    given().auth().oauth2(TestIdentity.token("eve", "partner")).get(ORDERS).then().statusCode(403);
  }

  @Test
  void supportSeesOrdersButPlacesNone() {
    support("olga")
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .body("{\"items\":[{\"sku\":\"TEA-0001\",\"quantity\":1}]}")
        .post(ORDERS)
        .then()
        .statusCode(403);
  }

  @Test
  void theServiceSaysThatItIsReady() {
    given().get("/health/ready").then().statusCode(200).body("status", is("UP"));
    given().get("/health/live").then().statusCode(200).body("status", is("UP"));
  }
}
