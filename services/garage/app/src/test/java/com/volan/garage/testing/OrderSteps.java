package com.volan.garage.testing;

import static io.restassured.RestAssured.given;

import com.volan.commons.test.TestIdentity;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** What people do in the tests, in their words. */
public final class OrderSteps {

  public static final String ORDERS = "/orders/v1/orders";

  private OrderSteps() {}

  public static RequestSpecification customer(final String name) {
    return given().auth().oauth2(TestIdentity.token(name, "customer"));
  }

  public static RequestSpecification support(final String name) {
    return given().auth().oauth2(TestIdentity.token(name, "support"));
  }

  public static ValidatableResponse place(
      final String name, final String key, final String sku, final int quantity) {
    return customer(name)
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body("{\"items\":[{\"sku\":\"%s\",\"quantity\":%d}]}".formatted(sku, quantity))
        .post(ORDERS)
        .then();
  }

  public static String placedOrder(final String name, final String key) {
    return place(name, key, "TEA-0001", 1).statusCode(201).extract().path("orderId");
  }

  public static ValidatableResponse cancel(final RequestSpecification who, final String orderId) {
    return who.post(ORDERS + "/" + orderId + "/cancellation").then();
  }
}
