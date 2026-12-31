package com.volan.garage.test;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.volan.garage.generated.contract.orders.v1.model.Order;
import com.volan.garage.generated.contract.orders.v1.model.PlaceOrder;
import com.volan.garage.generated.contract.orders.v1.model.PlaceOrderItem;
import com.volan.testdata.NewOrder;
import io.restassured.RestAssured;
import io.restassured.config.ObjectMapperConfig;
import io.restassured.config.RestAssuredConfig;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.UUID;

/**
 * The service as a client sees it. The answers are read with the classes of the contract, and a
 * field the contract does not know is an error.
 */
public final class Orders {

  public static final String PATH = "/orders/v1/orders";

  private static final String BASE_URL = System.getProperty("baseUrl", "http://127.0.0.1:8080");

  private static final ObjectMapper STRICT =
      new ObjectMapper()
          .registerModule(new JavaTimeModule())
          .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);

  private static final RestAssuredConfig CONFIG =
      RestAssuredConfig.config()
          .objectMapperConfig(
              new ObjectMapperConfig().jackson2ObjectMapperFactory((_, _) -> STRICT));

  private Orders() {}

  public static RequestSpecification nobody() {
    return RestAssured.given().config(CONFIG).baseUri(BASE_URL).contentType(ContentType.JSON);
  }

  public static RequestSpecification customer(final String name) {
    return nobody().auth().oauth2(Tokens.of(name, "customer"));
  }

  /** An order of the generator, as the contract writes it. */
  public static Response place(final String name, final NewOrder order) {
    final List<PlaceOrderItem> items =
        order.items().stream()
            .map(i -> new PlaceOrderItem().sku(i.sku()).quantity(i.quantity()))
            .toList();
    return customer(name)
        .header("Idempotency-Key", order.key().toString())
        .body(new PlaceOrder().items(items))
        .post(PATH);
  }

  public static Response place(final String name, final String sku, final int quantity) {
    return customer(name)
        .header("Idempotency-Key", UUID.randomUUID().toString())
        .body(new PlaceOrder().items(List.of(new PlaceOrderItem().sku(sku).quantity(quantity))))
        .post(PATH);
  }

  public static Order placed(final String name) {
    return place(name, "TEA-0001", 1).then().statusCode(201).extract().as(Order.class);
  }

  public static Order get(final String name, final UUID orderId) {
    return customer(name)
        .get(PATH + "/" + orderId)
        .then()
        .statusCode(200)
        .extract()
        .as(Order.class);
  }
}
