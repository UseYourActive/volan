package com.volan.garage.api.messaging.shipment.boundary;

import com.volan.commons.messaging.EventEnvelope;
import com.volan.commons.messaging.QueueListeners;
import com.volan.garage.bm.order.boundary.OrderFacade;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import java.util.UUID;

/**
 * Hears that parcels have left. A queue is a way in like REST: it translates and decides nothing.
 */
@ApplicationScoped
public class ShipmentSubscriber {

  private static final String DISPATCHED = "ShipmentDispatched";

  private final QueueListeners listeners;
  private final OrderFacade orders;
  private final ShipmentsConfig config;

  public ShipmentSubscriber(
      final QueueListeners listeners, final OrderFacade orders, final ShipmentsConfig config) {
    this.listeners = listeners;
    this.orders = orders;
    this.config = config;
  }

  void start(@Observes final StartupEvent event) {
    listeners.listen("shipments", config.queueUrl(), this::handle);
  }

  public void handle(final EventEnvelope event) {
    // Types we do not know may come any day, and are none of our business.
    if (DISPATCHED.equals(event.type())) {
      orders.shipped(event.id(), UUID.fromString(event.key()));
    }
  }
}
