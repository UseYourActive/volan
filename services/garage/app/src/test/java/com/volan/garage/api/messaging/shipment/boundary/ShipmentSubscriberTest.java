package com.volan.garage.api.messaging.shipment.boundary;

import static com.volan.garage.testing.OrderSteps.ORDERS;
import static com.volan.garage.testing.OrderSteps.cancel;
import static com.volan.garage.testing.OrderSteps.customer;
import static com.volan.garage.testing.OrderSteps.placedOrder;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.is;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.volan.commons.error.ConflictException;
import com.volan.commons.messaging.EventEnvelope;
import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CatalogStandIn;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(CatalogStandIn.class)
class ShipmentSubscriberTest {

  @Inject ShipmentSubscriber subscriber;
  @Inject Database database;

  @BeforeEach
  void startFresh() {
    database.clean();
    CatalogStandIn.behaveWell();
  }

  @Test
  void theSameParcelShipsAnOrderOnce() {
    final String orderId = placedOrder("anna", "click-0001");
    final EventEnvelope event = event("ShipmentDispatched", orderId);

    subscriber.handle(event);
    subscriber.handle(event);

    customer("anna").get(ORDERS + "/" + orderId).then().body("status", is("SHIPPED"));
    assertThat(database.events(orderId)).containsExactly("OrderPlaced", "OrderShipped");
  }

  @Test
  void aShippedOrderIsNotCancelled() {
    final String orderId = placedOrder("anna", "click-0001");
    subscriber.handle(event("ShipmentDispatched", orderId));

    cancel(customer("anna"), orderId).statusCode(409).body("code", is("ORDER_STATE_CONFLICT"));
  }

  /** A person has to look at it, so the message must end in the dead letter queue. */
  @Test
  void aParcelForACancelledOrderFailsAndIsNotMarkedAsHandled() {
    final String orderId = placedOrder("anna", "click-0001");
    cancel(customer("anna"), orderId).statusCode(200);

    assertThatThrownBy(() -> subscriber.handle(event("ShipmentDispatched", orderId)))
        .isInstanceOf(ConflictException.class);

    assertThat(database.count("t_inbox")).isZero();
  }

  @Test
  void otherTypesAreNoneOfOurBusiness() {
    subscriber.handle(event("ShipmentWeighed", "not even an id"));

    assertThat(database.count("t_inbox")).isZero();
  }

  private static EventEnvelope event(final String type, final String key) {
    return new EventEnvelope(
        UUID.randomUUID(),
        type,
        key,
        Instant.EPOCH,
        "complaint-4711",
        JsonNodeFactory.instance.objectNode());
  }
}
