package com.volan.garage.bm.order.control;

import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.commons.messaging.Inbox;
import com.volan.commons.messaging.Outbox;
import com.volan.garage.bm.order.entity.OrderBE;
import com.volan.garage.bm.order.entity.OrderErrorCode;
import com.volan.garage.bm.order.entity.OrderItemBE;
import com.volan.garage.bm.order.entity.OrderRequestDO;
import com.volan.garage.bm.order.entity.OrderStatus;
import com.volan.garage.bm.order.entity.RequesterDO;
import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.metrics.LongCounter;
import io.opentelemetry.api.metrics.Meter;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of an order. Each method is one transaction: the new state and the event about it
 * are written together or not at all. No method calls another system.
 */
@ApplicationScoped
@Transactional
public class OrderChangesBA {

  private static final Logger LOG = Logger.getLogger(OrderChangesBA.class);

  private final OrderAccessBA access;
  private final Outbox outbox;
  private final Inbox inbox;
  private final Clock clock;
  private final LongCounter counter;

  public OrderChangesBA(
      final OrderAccessBA access,
      final Outbox outbox,
      final Inbox inbox,
      final Clock clock,
      final Meter meter) {
    this.access = access;
    this.outbox = outbox;
    this.inbox = inbox;
    this.clock = clock;
    // The number that shows whether the business works.
    this.counter = meter.counterBuilder("orders.changes").build();
  }

  /** A repeated click gets the first order. */
  public OrderBE place(final OrderRequestDO request, final List<OrderItemBE> items) {
    final OrderBE order =
        new OrderBE(
            UUID.randomUUID(),
            request.customerId(),
            OrderStatus.PLACED,
            // As exact as the database, so the first answer and later ones are the same.
            clock.instant().truncatedTo(ChronoUnit.MICROS),
            items);
    if (access.insert(order, request.idempotencyKey())) {
      announce("OrderPlaced", order);
      return order;
    }
    final OrderBE earlier =
        access.findByKey(request.customerId(), request.idempotencyKey()).orElseThrow();
    if (!request.asksFor(earlier)) {
      throw new ConflictException(
          OrderErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to an order with other items");
    }
    return earlier;
  }

  public OrderBE cancel(final UUID orderId, final RequesterDO requester) {
    final OrderBE order =
        access
            .findForChange(orderId)
            .filter(requester::maySee)
            .orElseThrow(() -> notFound(orderId));
    if (order.status() == OrderStatus.CANCELLED) {
      return order;
    }
    return change(order, OrderStatus.CANCELLED, "OrderCancelled");
  }

  /** The message about a parcel can come twice. The second one changes nothing. */
  public void shipped(final UUID eventId, final UUID orderId) {
    if (!inbox.isNew(eventId)) {
      LOG.infof("Event %s was handled before", eventId);
      return;
    }
    final OrderBE order = access.findForChange(orderId).orElseThrow(() -> notFound(orderId));
    change(order, OrderStatus.SHIPPED, "OrderShipped");
  }

  public static NotFoundException notFound(final UUID orderId) {
    return new NotFoundException(OrderErrorCode.ORDER_NOT_FOUND, "There is no order " + orderId);
  }

  private OrderBE change(final OrderBE order, final OrderStatus next, final String event) {
    final OrderBE changed = order.become(next);
    access.updateStatus(changed.id(), changed.status());
    announce(event, changed);
    return changed;
  }

  private void announce(final String event, final OrderBE order) {
    outbox.append(
        event,
        order.id().toString(),
        new Payload(order.id(), order.customerId(), order.status().name(), order.totalCents()));
    counter.add(1, Attributes.of(AttributeKey.stringKey("event"), event));
    LOG.infof("%s: order %s", event, order.id());
  }

  /** What other services read. Its fields are described in api-management/offered/events. */
  record Payload(UUID orderId, String customerId, String status, long totalCents) {}
}
