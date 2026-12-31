package com.volan.garage.bm.order.entity;

import com.volan.commons.error.ConflictException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** An order. It never changes; a step gives a new one, and a wrong step is refused here. */
public record OrderBE(
    UUID id, String customerId, OrderStatus status, Instant placedAt, List<OrderItemBE> items) {

  public OrderBE {
    items = List.copyOf(items);
  }

  public long totalCents() {
    return items.stream().mapToLong(OrderItemBE::totalCents).sum();
  }

  public OrderBE become(final OrderStatus next) {
    if (!status.canBecome(next)) {
      throw new ConflictException(
          OrderErrorCode.ORDER_STATE_CONFLICT,
          "Order " + id + " is " + status + " and cannot become " + next);
    }
    return new OrderBE(id, customerId, next, placedAt, items);
  }
}
