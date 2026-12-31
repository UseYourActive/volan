package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.volan.garage.generated.contract.orders.v1.model.Order;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("system")
class OrderJourneyTest {

  @Test
  void fromTheClickToTheParcel() {
    // GIVEN
    final UUID orderId = Orders.placed("anna").getOrderId();

    // WHEN the partner tells it twice, as partners do
    final UUID eventId = UUID.randomUUID();
    Queues.parcelHasLeft(eventId, orderId);
    Queues.parcelHasLeft(eventId, orderId);

    // THEN
    await()
        .atMost(Duration.ofSeconds(60))
        .until(() -> Orders.get("anna", orderId).getStatus() == Order.StatusEnum.SHIPPED);
    assertThat(Queues.waitForEvents(orderId, 2)).containsExactly("OrderPlaced", "OrderShipped");
  }

  @Test
  void aParcelForACancelledOrderWaitsForAPerson() {
    // GIVEN
    final UUID orderId = Orders.placed("anna").getOrderId();
    Orders.customer("anna")
        .post(Orders.PATH + "/" + orderId + "/cancellation")
        .then()
        .statusCode(200);

    // WHEN
    Queues.parcelHasLeft(UUID.randomUUID(), orderId);

    // THEN
    Queues.waitForDeadLetter(orderId);
    assertThat(Orders.get("anna", orderId).getStatus()).isEqualTo(Order.StatusEnum.CANCELLED);
  }
}
