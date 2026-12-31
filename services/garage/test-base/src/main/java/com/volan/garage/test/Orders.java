package com.volan.garage.test;

import com.volan.garage.generated.contract.orders.v1.model.Order;
import com.volan.garage.generated.contract.orders.v1.model.PlaceOrder;
import com.volan.garage.generated.contract.orders.v1.model.PlaceOrderItem;
import com.volan.testdata.NewOrder;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.UUID;

/** What customers do with their orders, as a client of the running service does it. */
public final class Orders {

  public static final String PATH = "/orders/v1/orders";

  private Orders() {}

  public static RequestSpecification nobody() {
    return Client.nobody();
  }

  public static RequestSpecification customer(final String name) {
    return Client.signedIn(name, "customer");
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
