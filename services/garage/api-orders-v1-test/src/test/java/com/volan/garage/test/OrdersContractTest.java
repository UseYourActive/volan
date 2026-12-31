package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.orders.v1.model.Order;
import com.volan.garage.generated.contract.orders.v1.model.OrderPage;
import com.volan.garage.generated.contract.orders.v1.model.Problem;
import com.volan.testdata.BrokenOrder;
import com.volan.testdata.NewOrder;
import com.volan.testdata.Product;
import com.volan.testdata.TestData;
import io.restassured.response.Response;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class OrdersContractTest {

  private final String anna = "anna-" + UUID.randomUUID();

  @Test
  void anOrderHasEverythingTheContractPromises() {
    final Order order = Orders.placed(anna);

    assertThat(order.getOrderId()).isNotNull();
    assertThat(order.getCustomerId()).isEqualTo(anna);
    assertThat(order.getStatus()).isEqualTo(Order.StatusEnum.PLACED);
    assertThat(order.getTotalCents()).isEqualTo(499);
    assertThat(order.getPlacedAt()).isNotNull();
    assertThat(order.getItems())
        .singleElement()
        .satisfies(i -> assertThat(i.getSku()).isEqualTo("TEA-0001"));
    assertThat(Orders.get(anna, order.getOrderId())).isEqualTo(order);
  }

  @Test
  void aListHasPages() {
    final Order first = Orders.placed(anna);
    final Order second = Orders.placed(anna);

    final OrderPage page = page("?size=1");
    assertThat(page.getOrders()).containsExactly(second);
    assertThat(page("?size=1&after=" + page.getNextAfter()))
        .satisfies(last -> assertThat(last.getOrders()).containsExactly(first))
        .satisfies(last -> assertThat(last.getNextAfter()).isNull());
  }

  @Test
  void aCancelledOrderSaysSo() {
    final Order order = Orders.placed(anna);

    final Order cancelled =
        Orders.customer(anna)
            .post(Orders.PATH + "/" + order.getOrderId() + "/cancellation")
            .then()
            .statusCode(200)
            .extract()
            .as(Order.class);

    assertThat(cancelled.getStatus()).isEqualTo(Order.StatusEnum.CANCELLED);
  }

  @Test
  void everyRefusalHasTheSameForm() {
    assertProblem(Orders.nobody().get(Orders.PATH), 401, "NOT_SIGNED_IN");
    assertProblem(
        Orders.customer(anna).get(Orders.PATH + "/" + UUID.randomUUID()), 404, "ORDER_NOT_FOUND");
    assertProblem(Orders.place(anna, "tea", 1), 400, "INVALID_REQUEST");
    assertProblem(Orders.place(anna, "XXX-0001", 1), 422, "UNKNOWN_PRODUCT");
  }

  @Test
  void ordersAsInRealLifeCostWhatTheirProductsCost() {
    final Map<String, Long> prices =
        Product.ALL.stream().collect(Collectors.toMap(Product::sku, Product::priceCents));
    for (final NewOrder wanted : TestData.random().orders(20, 5)) {
      final Order order =
          Orders.place(anna, wanted).then().statusCode(201).extract().as(Order.class);

      assertThat(order.getTotalCents())
          .as("%s", wanted)
          .isEqualTo(
              wanted.items().stream().mapToLong(i -> i.quantity() * prices.get(i.sku())).sum());
    }
  }

  @Test
  void everyMistakeIsRefusedAndNoneIsAFaultOfTheServer() {
    final TestData data = TestData.random();
    for (final BrokenOrder broken : data.brokenOrders()) {
      assertProblem(Orders.place(anna, broken.order()), 400, "INVALID_REQUEST");
    }
    // The same click with another product: a mistake of the client that must not be hidden
    final NewOrder order = data.order();
    Orders.place(anna, order).then().statusCode(201);
    final List<NewOrder.Item> other = List.of(new NewOrder.Item("TEA-0001", 77));
    assertProblem(Orders.place(anna, order.with(other)), 409, "IDEMPOTENCY_KEY_REUSED");
  }

  private OrderPage page(final String query) {
    return Orders.customer(anna)
        .get(Orders.PATH + query)
        .then()
        .statusCode(200)
        .extract()
        .as(OrderPage.class);
  }

  private static void assertProblem(final Response answer, final int status, final String code) {
    final Problem problem =
        answer
            .then()
            .statusCode(status)
            .contentType("application/problem+json")
            .extract()
            .as(Problem.class);
    assertThat(problem.getCode()).isEqualTo(code);
    assertThat(problem.getStatus()).isEqualTo(status);
    assertThat(problem.getRequestId()).isNotBlank();
  }
}
